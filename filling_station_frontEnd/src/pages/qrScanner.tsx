import { useEffect, useState } from "react";
import "../pages/qrScanner.css";
import { SideBar } from "./sidebar";
import { getStationBookings, fulfillBookingByQR, type BookingRecord } from "../services/bookingService";
import { showSuccessAlert, showErrorAlert } from "../services/alertService";
import { FaCheck, FaListAlt } from "react-icons/fa";
import { MdQrCodeScanner } from "react-icons/md";

const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Pending Payment",
  PAID: "Paid",
  FULFILLED: "Fulfilled",
  CANCELLED: "Cancelled",
};

const QRScanner = () => {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [qrInput, setQrInput] = useState("");
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string; booking?: BookingRecord } | null>(null);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "PAID" | "FULFILLED" | "PENDING_PAYMENT">("ALL");

  useEffect(() => {
    loadBookings();
  }, []);

  const loadBookings = async () => {
    try {
      setLoading(true);
      const data = await getStationBookings();
      setBookings(data.bookings || []);
    } catch {
      setBookings([]);
    } finally {
      setLoading(false);
    }
  };

  const handleFulfill = async () => {
    const token = qrInput.trim();
    if (!token) {
      showErrorAlert("Please paste the QR token or scan the QR code.");
      return;
    }
    setScanning(true);
    setResult(null);
    try {
      const data = await fulfillBookingByQR(token);
      setResult({ ok: true, msg: data.message, booking: data.booking });
      setQrInput("");
      await showSuccessAlert(`✅ ${data.message}`);
      loadBookings();
    } catch (err: any) {
      const msg = err?.response?.data?.message || err.message || "Failed to fulfil booking";
      setResult({ ok: false, msg });
      showErrorAlert(msg);
    } finally {
      setScanning(false);
    }
  };

  const filtered = bookings.filter(
    (b) => filterStatus === "ALL" || b.status === filterStatus,
  );

  return (
    <div className="qrs-page">
      <SideBar />
      <main className="qrs-main">
        <div className="qrs-header">
          <h1>🔲 QR Scanner</h1>
          <p>Scan or paste the driver's booking QR code to dispense fuel and mark the booking fulfilled.</p>
        </div>

        <div className="qrs-grid">
          {/* Left: Scanner Panel */}
          <div className="qrs-scanner-card">
            <p className="qrs-card-title"><MdQrCodeScanner style={{ fontSize: "1.3rem", color: "#22c55e" }} /> Fulfil Booking</p>

            <div className="qrs-token-area">
              <textarea
                className="qrs-token-input"
                placeholder="Paste QR token here, or use a USB QR scanner — it will type the value automatically…"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                onKeyDown={(e) => {
                  // Most USB QR scanners press Enter after scanning
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleFulfill();
                  }
                }}
                autoFocus
              />

              <button
                className="qrs-fulfill-btn"
                onClick={handleFulfill}
                disabled={scanning || !qrInput.trim()}
              >
                <FaCheck />
                {scanning ? "Processing…" : "Fulfil Booking & Dispense Fuel"}
              </button>

              <div className="qrs-hint">
                💡 Use a USB or Bluetooth QR scanner — aim at the driver's screen and press the trigger.
                The token auto-fills and pressing <strong>Enter</strong> confirms.
              </div>
            </div>

            {/* Result */}
            {result && (
              <div className={`qrs-result ${result.ok ? "success" : "error"}`}>
                <h4>{result.ok ? "✅ Booking Fulfilled!" : "❌ Error"}</h4>
                <p>{result.msg}</p>
                {result.ok && result.booking && (
                  <>
                    <p>Driver: <strong>{typeof result.booking.driver === "object" ? result.booking.driver.userName : ""}</strong></p>
                    <p>Fuel: <strong>{result.booking.fuelType}</strong></p>
                    <p>Litres: <strong>{result.booking.litresBooked} L</strong></p>
                    <p>Amount: <strong>Rs. {result.booking.amountPaid?.toLocaleString()}</strong></p>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right: Bookings List */}
          <div className="qrs-scanner-card">
            <p className="qrs-card-title"><FaListAlt style={{ color: "#22c55e" }} /> Station Bookings</p>

            <div className="qrs-filter-tabs">
              {(["ALL", "PAID", "FULFILLED", "PENDING_PAYMENT"] as const).map((s) => (
                <button
                  key={s}
                  className={`qrs-filter-tab ${filterStatus === s ? "active" : ""}`}
                  onClick={() => setFilterStatus(s)}
                >
                  {s === "ALL" ? "All" : STATUS_LABEL[s]}
                  {" "}({s === "ALL" ? bookings.length : bookings.filter(b => b.status === s).length})
                </button>
              ))}
            </div>

            {loading ? (
              <div className="qrs-empty">Loading bookings…</div>
            ) : filtered.length === 0 ? (
              <div className="qrs-empty">No bookings found.</div>
            ) : (
              <div className="qrs-booking-list">
                {filtered.map((bk) => (
                  <div key={bk._id} className="qrs-booking-item">
                    <div>
                      <h5>{bk.fuelType} — {bk.litresBooked} L</h5>
                      <p>Driver: <strong>{typeof bk.driver === "object" ? bk.driver.userName : bk.driver}</strong></p>
                      <p>Rs. {bk.amountPaid?.toLocaleString()} · {new Date(bk.createdAt).toLocaleString("en-LK")}</p>
                      {bk.status === "FULFILLED" && bk.fulfilledAt && (
                        <p>Fulfilled: {new Date(bk.fulfilledAt).toLocaleString("en-LK")}</p>
                      )}
                    </div>
                    <span className={`qrs-badge ${bk.status}`}>{STATUS_LABEL[bk.status] || bk.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default QRScanner;
