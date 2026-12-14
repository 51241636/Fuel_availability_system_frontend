import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthConext";
import Login from "../pages/login";

const LoginRedirect = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p>Checking authentication...</p>
      </div>
    );
  }

  if (user) {
    switch (user.userRole?.toLowerCase()) {
      case "admin":
        return <Navigate to="/adminDashboard" replace />;

      case "owner":
        return <Navigate to="/dashboard" replace />;

      case "customer":
      case "driver":
        return <Navigate to="/customerMapView" replace />;

      default:
        return <Navigate to="/unauthorized" replace />;
    }
  }

  return <Login />;
};

export default LoginRedirect;
