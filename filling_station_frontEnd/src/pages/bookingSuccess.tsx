import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import QRCode from "react-qr-code";
import { confirmBookingPayment, type BookingRecord } from "../services/bookingService";

const BookingSuccess = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const orderId =
    params.get("orderId") ||
    params.get("order_id") ||
    sessionStorage.getItem("pendingBookingOrderId");
  const paymentId = params.get("payment_id") || params.get("paymentId") || undefined;

  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!orderId) {
      setError("No order ID found in URL.");
      setLoading(false);
      return;
    }
    confirmBookingPayment(orderId, paymentId)
      .then((data) => {
        sessionStorage.removeItem("pendingBookingOrderId");
        setBooking(data.booking);
      })
      .catch((err) => {
        setError(err?.response?.data?.message || err.message || "Failed to confirm booking");
      })
      .finally(() => setLoading(false));
  }, [orderId]);

  const styles: Record<string, React.CSSProperties> = {
    page: {
      minHeight: "100vh",
      background: "#0d0d0f",
      color: "#f3f4f6",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "Inter, system-ui, sans-serif",
      padding: "2rem",
    },
    card: {
      background: "#18181b",
      border: "1px solid #303036",
      borderRadius: "20px",
      padding: "2.5rem",
      maxWidth: "420px",
      width: "100%",
      textAlign: "center",
    },
    success: { color: "#22c55e", fontSize: "3rem", marginBottom: "0.5rem" },
    h2: { fontSize: "1.4rem", fontWeight: 800, margin: "0 0 0.3rem", color: "#f3f4f6" },
    sub: { color: "#9ca3af", fontSize: "0.85rem", marginBottom: "1.5rem" },
    qrBox: {
      background: "#fff",
      padding: "1.2rem",
      borderRadius: "12px",
      display: "inline-block",
      marginBottom: "1.2rem",
    },
    info: {
      background: "rgba(34,197,94,0.07)",
      border: "1px solid rgba(34,197,94,0.25)",
      borderRadius: "12px",
      padding: "1rem 1.2rem",
      marginBottom: "1.5rem",
      textAlign: "left",
    },
    infoRow: { display: "flex", justifyContent: "space-between", padding: "0.25rem 0", fontSize: "0.85rem" },
    infoLabel: { color: "#9ca3af" },
    infoValue: { color: "#f3f4f6", fontWeight: 600 },
    btn: {
      background: "linear-gradient(135deg,#22c55e,#16a34a)",
      color: "#fff",
      border: "none",
      borderRadius: "12px",
      padding: "0.8rem 2rem",
      fontWeight: 700,
      fontSize: "0.95rem",
      cursor: "pointer",
      width: "100%",
      marginBottom: "0.75rem",
    },
    btnSecondary: {
      background: "#303036",
      color: "#9ca3af",
      border: "none",
      borderRadius: "12px",
      padding: "0.7rem 2rem",
      fontWeight: 600,
      fontSize: "0.9rem",
      cursor: "pointer",
      width: "100%",
    },
    error: { color: "#ef4444", fontSize: "0.9rem", marginBottom: "1rem" },
  };

  if (loading) return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={{ color: "#22c55e", fontSize: "2rem", marginBottom: "1rem" }}>⚡</div>
        <p style={{ color: "#9ca3af" }}>Confirming your booking…</p>
      </div>
    </div>
  );

  if (error) return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={{ color: "#ef4444", fontSize: "2.5rem", marginBottom: "0.5rem" }}>❌</div>
        <h2 style={styles.h2}>Something went wrong</h2>
        <p style={styles.error}>{error}</p>
        <button style={styles.btn} onClick={() => navigate("/fuelBooking")}>Back to Bookings</button>
      </div>
    </div>
  );

  const stationName = typeof booking?.station === "object" ? booking?.station.stationName : "";
  const stationAddress = typeof booking?.station === "object" ? booking?.station.stationAddress : "";

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.success}>✅</div>
        <h2 style={styles.h2}>Payment Successful!</h2>
        <p style={styles.sub}>Your fuel has been reserved. Show this QR at the pump.</p>

        {booking?.qrToken && (
          <div style={styles.qrBox}>
            <QRCode value={booking.qrToken} size={200} />
          </div>
        )}

        <div style={styles.info}>
          <div style={styles.infoRow}>
            <span style={styles.infoLabel}>Station</span>
            <span style={styles.infoValue}>{stationName}</span>
          </div>
          <div style={styles.infoRow}>
            <span style={styles.infoLabel}>Address</span>
            <span style={styles.infoValue}>{stationAddress}</span>
          </div>
          <div style={styles.infoRow}>
            <span style={styles.infoLabel}>Fuel Type</span>
            <span style={styles.infoValue}>{booking?.fuelType}</span>
          </div>
          <div style={styles.infoRow}>
            <span style={styles.infoLabel}>Litres Reserved</span>
            <span style={{ ...styles.infoValue, color: "#22c55e" }}>{booking?.litresBooked} L</span>
          </div>
          <div style={styles.infoRow}>
            <span style={styles.infoLabel}>Amount Paid</span>
            <span style={styles.infoValue}>Rs. {booking?.amountPaid?.toLocaleString()}</span>
          </div>
          <div style={styles.infoRow}>
            <span style={styles.infoLabel}>Price / Litre</span>
            <span style={styles.infoValue}>Rs. {booking?.pricePerLitre}</span>
          </div>
          <div style={styles.infoRow}>
            <span style={styles.infoLabel}>Booking Ref</span>
            <span style={{ ...styles.infoValue, fontSize: "0.73rem", fontFamily: "monospace" }}>
              {booking?.orderId}
            </span>
          </div>
        </div>

        <p style={{ fontSize: "0.75rem", color: "#6b7280", marginBottom: "1.2rem" }}>
          ⚠️ This QR code is valid for a <strong>single use only</strong>. The station attendant will scan it to dispense your fuel.
        </p>

        <button style={styles.btn} onClick={() => navigate("/fuelBooking?tab=mybookings")}>
          View My Bookings
        </button>
        <button style={styles.btnSecondary} onClick={() => navigate("/customerMapView")}>
          Back to Map
        </button>
      </div>
    </div>
  );
};

export default BookingSuccess;
