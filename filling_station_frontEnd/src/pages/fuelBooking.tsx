import { useEffect, useState } from "react";
import "../pages/fuelBooking.css";
import { CustomerSideBar } from "./customerSideBar";
import {
  initiateBooking,
  getMyBookings,
  cancelBooking,
  type BookingRecord,
} from "../services/bookingService";
import { getAllStations } from "../services/mapViewService";
import { useStationStockUpdates } from "../services/socket";
import {
  showSuccessAlert,
  showErrorAlert,
  showWarningAlert,
} from "../services/alertService";
import QRCode from "react-qr-code";
import {
  FaGasPump, FaSearch, FaTimes, FaQrcode,
  FaMapMarkerAlt, FaPhone, FaBolt,
} from "react-icons/fa";
import { MdLocalGasStation } from "react-icons/md";

interface StationFuel { fuelType: string; available: boolean; fuelPrice: number; currentStock: number; }
interface StationItem {
  _id: string;
  stationName: string;
  stationAddress: string;
  stationContact: string;
  fuels: StationFuel[];
  openTime: string;
  closeTime: string;
}

const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Pending Payment",
  PAID: "Paid – Show QR",
  FULFILLED: "Fulfilled ✓",
  CANCELLED: "Cancelled",
};

const FuelBooking = () => {
  const [stations, setStations] = useState<StationItem[]>([]);
  const [myBookings, setMyBookings] = useState<BookingRecord[]>([]);
  const [loadingStations, setLoadingStations] = useState(true);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"book" | "mybookings">("book");

  // Booking panel state
  const [selectedStation, setSelectedStation] = useState<StationItem | null>(null);
  const [selectedFuel, setSelectedFuel] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // QR modal
  const [qrBooking, setQrBooking] = useState<BookingRecord | null>(null);

  useEffect(() => {
    loadStations();
    loadBookings();
  }, []);

  // Live stock: keep station list + open booking panel in sync with owner updates
  useStationStockUpdates(
    (update) => {
      const applyUpdate = (station: StationItem): StationItem =>
        station._id !== update.stationId
          ? station
          : {
              ...station,
              fuels: update.fuels.map((f) => ({
                fuelType: f.fuelType,
                available: f.available,
                fuelPrice: f.fuelPrice,
                currentStock: f.currentStock,
              })),
            };

      setStations((prev) => prev.map(applyUpdate));
      setSelectedStation((prev) => (prev ? applyUpdate(prev) : prev));

      // If the fuel the driver picked just ran out, tell them and clear the choice
      if (selectedStation?._id === update.stationId && selectedFuel) {
        const picked = update.fuels.find((f) => f.fuelType === selectedFuel);
        if (!picked || !picked.available || picked.currentStock <= 0) {
          setSelectedFuel("");
          showWarningAlert(`${selectedFuel} is no longer available at this station.`);
        }
      }
    },
    () => loadStations(), // reload after a dropped connection comes back
  );

  /** Post the server-signed PayHere fields exactly as received (same approach as registration). */
  const startPayHerePayment = (paymentUrl: string, paymentData: Record<string, string>) => {
    const form = document.createElement("form");
    form.method = "POST";
    form.action = paymentUrl;

    Object.entries(paymentData).forEach(([key, value]) => {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = key;
      input.value = String(value ?? "");
      form.appendChild(input);
    });

    document.body.appendChild(form);
    form.submit();
  };

  const loadStations = async () => {
    try {
      setLoadingStations(true);
      const data = await getAllStations();
      setStations(data?.allStations || data || []);
    } catch {
      setStations([]);
    } finally {
      setLoadingStations(false);
    }
  };

  const loadBookings = async () => {
    try {
      setLoadingBookings(true);
      const data = await getMyBookings();
      setMyBookings(data.bookings || []);
    } catch {
      setMyBookings([]);
    } finally {
      setLoadingBookings(false);
    }
  };

  const availableFuels = selectedStation?.fuels.filter(
    (f) => f.available && f.currentStock > 0,
  ) || [];

  const selectedFuelEntry = availableFuels.find((f) => f.fuelType === selectedFuel);
  const litresPreview = selectedFuelEntry && Number(amount) > 0
    ? (Number(amount) / selectedFuelEntry.fuelPrice).toFixed(2)
    : "—";

  const handleBook = async () => {
    if (!selectedStation || !selectedFuel || !amount || Number(amount) <= 0) {
      showWarningAlert("Please select a fuel type and enter a valid amount.");
      return;
    }
    if (Number(amount) < 100) {
      showWarningAlert("Minimum booking amount is Rs. 100.");
      return;
    }
    try {
      setSubmitting(true);
      const result = await initiateBooking({
        stationId: selectedStation._id,
        fuelType: selectedFuel,
        amountPaid: Number(amount),
      });

      if (!result.paymentUrl || !result.payment) {
        throw new Error("Payment details not received from server.");
      }

      // Remember the order so the success page can confirm it after PayHere redirects back
      sessionStorage.setItem("pendingBookingOrderId", result.orderId);

      startPayHerePayment(result.paymentUrl, result.payment as unknown as Record<string, string>);
    } catch (err: any) {
      showErrorAlert(err?.response?.data?.message || err.message || "Booking failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (bookingId: string) => {
    try {
      await cancelBooking(bookingId);
      showSuccessAlert("Booking cancelled.");
      loadBookings();
    } catch (err: any) {
      showErrorAlert(err?.response?.data?.message || "Failed to cancel booking");
    }
  };

  const filteredStations = stations.filter((s) =>
    s.stationName.toLowerCase().includes(search.toLowerCase()) ||
    s.stationAddress.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="bk-page">
      <CustomerSideBar />

      <main className="bk-main">
        {/* Header */}
        <div className="bk-header">
          <h1>⚡ Fuel Booking</h1>
          <p>Pre-pay for fuel at any registered station. Get a QR code — just scan and fill up.</p>
        </div>

        {/* Tabs */}
        <div className="bk-tabs">
          <button
            className={`bk-tab ${activeTab === "book" ? "active" : ""}`}
            onClick={() => setActiveTab("book")}
          >
            🏪 Find Stations &amp; Book
          </button>
          <button
            className={`bk-tab ${activeTab === "mybookings" ? "active" : ""}`}
            onClick={() => { setActiveTab("mybookings"); loadBookings(); }}
          >
            📋 My Bookings {myBookings.filter(b => b.status === "PAID").length > 0 && (
              <span style={{
                background: "#22c55e", color: "#000", borderRadius: "999px",
                padding: "1px 7px", fontSize: "0.7rem", marginLeft: "6px", fontWeight: 800,
              }}>
                {myBookings.filter(b => b.status === "PAID").length}
              </span>
            )}
          </button>
        </div>

        {/* ── BOOK FUEL TAB ── */}
        {activeTab === "book" && (
          <>
            <div className="bk-search">
              <FaSearch className="bk-search-icon" />
              <input
                placeholder="Search stations by name or address…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {loadingStations ? (
              <div className="bk-loading"><MdLocalGasStation /> Loading stations…</div>
            ) : filteredStations.length === 0 ? (
              <div className="bk-empty">
                <FaGasPump />
                <h3>No stations found</h3>
              </div>
            ) : (
              <div className="bk-station-grid">
                {filteredStations.map((st) => (
                  <div
                    key={st._id}
                    className={`bk-station-card ${selectedStation?._id === st._id ? "selected" : ""}`}
                    onClick={() => { setSelectedStation(st); setSelectedFuel(""); setAmount(""); }}
                  >
                    <p className="bk-station-name">{st.stationName}</p>
                    <p className="bk-station-address">
                      <FaMapMarkerAlt style={{ marginRight: 4, opacity: 0.6 }} />
                      {st.stationAddress}
                    </p>
                    {st.stationContact && (
                      <p className="bk-station-contact">
                        <FaPhone style={{ marginRight: 4, opacity: 0.6 }} />
                        {st.stationContact}
                      </p>
                    )}
                    <div className="bk-fuel-pills">
                      {(st.fuels || []).map((f) => (
                        <span
                          key={f.fuelType}
                          className={`bk-fuel-pill ${!f.available || f.currentStock <= 0 ? "unavailable" : ""}`}
                        >
                          {f.fuelType}
                          {f.fuelPrice ? ` · Rs.${f.fuelPrice}/L` : ""}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ── MY BOOKINGS TAB ── */}
        {activeTab === "mybookings" && (
          <>
            {loadingBookings ? (
              <div className="bk-loading"><FaGasPump /> Loading your bookings…</div>
            ) : myBookings.length === 0 ? (
              <div className="bk-empty">
                <FaQrcode style={{ fontSize: "2.5rem", opacity: 0.25, display: "block", margin: "0 auto 1rem" }} />
                <h3>No bookings yet</h3>
                <p>Book fuel at a station to get started.</p>
              </div>
            ) : (
              <div className="bk-booking-list">
                {myBookings.map((bk) => (
                  <div key={bk._id} className="bk-booking-card">
                    <div className="bk-booking-info">
                      <h4>
                        <FaGasPump style={{ marginRight: 6, color: "#22c55e" }} />
                        {bk.fuelType} — {bk.litresBooked}L
                      </h4>
                      <p>
                        <strong style={{ color: "#f3f4f6" }}>
                          {typeof bk.station === "object" ? bk.station.stationName : bk.station}
                        </strong>
                      </p>
                      <p>{typeof bk.station === "object" ? bk.station.stationAddress : ""}</p>
                      <p>Rs. {bk.amountPaid.toLocaleString()} paid @ Rs.{bk.pricePerLitre}/L</p>
                      <p style={{ fontSize: "0.73rem", color: "#6b7280" }}>
                        {new Date(bk.createdAt).toLocaleString("en-LK")}
                      </p>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.5rem" }}>
                      <span className={`bk-status-badge ${bk.status}`}>
                        {STATUS_LABEL[bk.status] || bk.status}
                      </span>
                      {(bk.status === "PAID") && (
                        <button className="bk-qr-btn" onClick={() => setQrBooking(bk)}>
                          <FaQrcode style={{ marginRight: 4 }} /> Show QR
                        </button>
                      )}
                      {bk.status === "PENDING_PAYMENT" && (
                        <button
                          className="bk-qr-btn"
                          style={{ color: "#ef4444", borderColor: "rgba(239,68,68,0.3)", background: "rgba(239,68,68,0.08)" }}
                          onClick={() => handleCancel(bk._id)}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* ── Booking Slide-up Panel ── */}
      {selectedStation && activeTab === "book" && (
        <div className="bk-panel-overlay" onClick={() => setSelectedStation(null)}>
          <div className="bk-panel" onClick={(e) => e.stopPropagation()}>
            <div className="bk-panel-header">
              <span className="bk-panel-title">Book Fuel</span>
              <button className="bk-panel-close" onClick={() => setSelectedStation(null)}>
                <FaTimes />
              </button>
            </div>

            <div className="bk-panel-station">
              <strong>{selectedStation.stationName}</strong>
              <span>{selectedStation.stationAddress}</span>
            </div>

            <div className="bk-form-group">
              <label>Select Fuel Type</label>
              <select value={selectedFuel} onChange={(e) => setSelectedFuel(e.target.value)}>
                <option value="">— Choose fuel —</option>
                {availableFuels.map((f) => (
                  <option key={f.fuelType} value={f.fuelType}>
                    {f.fuelType} — Rs. {f.fuelPrice}/L ({f.currentStock.toFixed(0)}L available)
                  </option>
                ))}
              </select>
              {availableFuels.length === 0 && (
                <p style={{ color: "#ef4444", fontSize: "0.78rem", marginTop: "0.3rem" }}>
                  No fuel currently available at this station.
                </p>
              )}
            </div>

            <div className="bk-form-group">
              <label>Amount to Pay (Rs.)</label>
              <input
                type="number"
                min="100"
                step="100"
                placeholder="e.g. 5000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>

            {selectedFuel && Number(amount) > 0 && (
              <div className="bk-calc-preview">
                <div>
                  <div className="bk-calc-label">You will receive</div>
                  <div className="bk-litres">{litresPreview} L</div>
                  <div className="bk-calc-label">of {selectedFuel}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="bk-calc-label">Price per litre</div>
                  <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "#3b82f6" }}>
                    Rs. {selectedFuelEntry?.fuelPrice}
                  </div>
                  <div className="bk-calc-label">Total paid</div>
                  <div style={{ fontSize: "1rem", fontWeight: 700, color: "#22c55e" }}>
                    Rs. {Number(amount).toLocaleString()}
                  </div>
                </div>
              </div>
            )}

            <button
              className="bk-pay-btn"
              onClick={handleBook}
              disabled={submitting || !selectedFuel || !amount || availableFuels.length === 0}
            >
              <FaBolt />
              {submitting ? "Processing…" : `Pay Rs. ${amount ? Number(amount).toLocaleString() : "—"} via PayHere`}
            </button>

            <p style={{ fontSize: "0.73rem", color: "#6b7280", textAlign: "center", marginTop: "0.75rem" }}>
              After payment, a QR code will be generated. Present it at the station pump.
            </p>
          </div>
        </div>
      )}

      {/* ── QR Code Modal ── */}
      {qrBooking && (
        <div className="bk-qr-modal-overlay" onClick={() => setQrBooking(null)}>
          <div className="bk-qr-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Your Fuel QR Code</h3>
            <p>Present this at the station pump. Valid once only.</p>

            <div className="bk-qr-box">
              <QRCode value={qrBooking.qrToken} size={200} />
            </div>

            <div className="bk-qr-info">
              <div>Station: <span>{typeof qrBooking.station === "object" ? qrBooking.station.stationName : ""}</span></div>
              <div>Fuel: <span>{qrBooking.fuelType}</span></div>
              <div>Litres: <span>{qrBooking.litresBooked} L</span></div>
              <div>Amount: <span>Rs. {qrBooking.amountPaid.toLocaleString()}</span></div>
            </div>

            <button className="bk-qr-close-btn" onClick={() => setQrBooking(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default FuelBooking;
