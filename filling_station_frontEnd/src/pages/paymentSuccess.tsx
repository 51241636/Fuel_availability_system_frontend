import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MdCheckCircle } from "react-icons/md";
import "../pages/paymentCancel.css";
import api from "../services/Api";

const PaymentSuccess = () => {
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    const confirmPayment = async () => {
      const orderId =
        searchParams.get("order_id") || searchParams.get("orderId");
      const paymentId = searchParams.get("payment_id");

      if (orderId) {
        try {
          await api.post("/payment/success", {
            orderId,
            paymentId,
          });
          setConfirmed(true);
        } catch (error) {
          console.error("Failed to confirm payment on return:", error);
        }
      } else {
        setConfirmed(true);
      }
      setLoading(false);
    };

    confirmPayment();
  }, [searchParams]);

  return (
    <div className="payment-status-container">
      <div className="payment-status-card">
        <MdCheckCircle className="payment-status-icon success" />

        <h1>Payment Successful!</h1>

        <p>
          Your registration payment of <strong>Rs. 500</strong> has been
          successfully received.
        </p>

        {loading ? (
          <p style={{ color: "#3b82f6" }}>Verifying payment confirmation...</p>
        ) : (
          <div
            style={{
              background: "#202024",
              padding: "16px",
              borderRadius: "12px",
              marginBottom: "24px",
              textAlign: "left",
              fontSize: "13px",
              lineHeight: "1.6",
            }}
          >
            <div
              style={{
                color: "#22c55e",
                fontWeight: 700,
                marginBottom: "4px",
              }}
            >
              ✓ Payment Status: {confirmed ? "SUCCESS (Confirmed)" : "SUCCESS"}
            </div>
            <div style={{ color: "#f59e0b", fontWeight: 600 }}>
              ⏳ Account Status: Pending Admin Approval
            </div>
            <p
              style={{
                margin: "8px 0 0",
                fontSize: "12px",
                color: "#a5a5b0",
              }}
            >
              A system administrator will review your registration and activate
              your station owner account shortly. Once activated, you can sign in
              and start managing fuel stocks.
            </p>
          </div>
        )}

        <Link to="/" className="payment-status-button success">
          Go to Sign In
        </Link>
      </div>
    </div>
  );
};

export default PaymentSuccess;
