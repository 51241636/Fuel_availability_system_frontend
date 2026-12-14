import { useEffect, useState, type FormEvent } from "react";
import "../pages/adminDashboard.css";
import { useAuth } from "../context/AuthConext";
import { useNavigate } from "react-router-dom";
import {
  type AdminUserData,
  type AdminStationData,
  fetchAllUsers,
  fetchAllStations,
  createSystemAdmin,
  approveStationOwner,
  updateUserStatus,
} from "../services/adminService";
import {
  showSuccessAlert,
  showErrorAlert,
  showWarningAlert,
} from "../services/alertService";

import {
  FaGasPump,
  FaUsers,
  FaUserShield,
  FaBuilding,
  FaPlus,
  FaSignOutAlt,
  FaSearch,
  FaSyncAlt,
  FaUserCheck,
  FaClock,
  FaCheckCircle,
  FaTimesCircle,
} from "react-icons/fa";
import {
  MdDashboard,
  MdLocalGasStation,
  MdPeople,
  MdAdminPanelSettings,
} from "react-icons/md";
import Swal from "sweetalert2";

type TabType = "overview" | "users" | "stations" | "addAdmin";

function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [loading, setLoading] = useState<boolean>(true);
  const [users, setUsers] = useState<AdminUserData[]>([]);
  const [stations, setStations] = useState<AdminStationData[]>([]);

  // Search & filter
  const [searchUser, setSearchUser] = useState<string>("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [searchStation, setSearchStation] = useState<string>("");

  // New admin form state
  const [adminForm, setAdminForm] = useState({
    firstName: "",
    userName: "",
    email: "",
    contact: "",
    address: "",
    password: "",
    confirmPassword: "",
  });
  const [formSubmitting, setFormSubmitting] = useState<boolean>(false);

  // Load data
  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [usersData, stationsData] = await Promise.all([
        fetchAllUsers().catch(() => []),
        fetchAllStations().catch(() => []),
      ]);
      setUsers(usersData);
      setStations(stationsData);
    } catch (error) {
      console.error("Failed to load admin data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const handleLogout = async () => {
    const result = await Swal.fire({
      title: "Sign out?",
      text: "Are you sure you want to log out from the Administrator Console?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Yes, log out",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#f00000",
      background: "#18181b",
      color: "#f5f5f5",
    });

    if (result.isConfirmed) {
      logout();
      navigate("/", { replace: true });
    }
  };

  // Approve a pending station owner
  const handleApproveOwner = async (u: AdminUserData) => {
    const isPaymentDone = u.paymentStatus === "SUCCESS";
    const paymentLabel = isPaymentDone
      ? "✓ Verified (Rs. 500 Paid)"
      : "⏳ Payment Pending (Rs. 500)";

    const confirm = await Swal.fire({
      title: "Approve Station Owner?",
      html: `
        <div style="text-align: left; font-size: 14px; line-height: 1.6;">
          <p>Are you sure you want to approve and activate station owner <b>${u.firstName || u.userName}</b> (@${u.userName})?</p>
          <div style="background: #202024; padding: 12px 14px; border-radius: 8px; margin: 12px 0;">
            <div>📧 Email: <b>${u.email}</b></div>
            <div>📞 Contact: <b>${u.contact || "—"}</b></div>
            <div>💳 Payment: <b style="color: ${isPaymentDone ? "#22c55e" : "#f59e0b"}">${paymentLabel}</b></div>
          </div>
          <p style="color: #22c55e; margin: 0; font-size: 13px;">✓ Once activated, the station owner will be allowed to log in and manage fuel availability.</p>
        </div>
      `,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Yes, Activate Station Owner",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#22c55e",
      background: "#18181b",
      color: "#f5f5f5",
    });

    if (!confirm.isConfirmed) return;

    try {
      await approveStationOwner(u._id);
      showSuccessAlert(
        `Station owner '${u.userName}' has been activated! They can now log in to the dashboard.`,
      );
      loadDashboardData();
    } catch (err: any) {
      showErrorAlert(
        err.response?.data?.message || "Failed to approve station owner.",
      );
    }
  };

  // Deactivate or activate user status
  const handleToggleStatus = async (u: AdminUserData) => {
    const isCurrentlyActive = u.userStatus === "ACTIVE";
    const newStatus = isCurrentlyActive ? "INACTIVE" : "ACTIVE";
    const actionLabel = isCurrentlyActive ? "deactivate" : "activate";

    const confirm = await Swal.fire({
      title: `${isCurrentlyActive ? "Deactivate" : "Activate"} User?`,
      text: `Are you sure you want to ${actionLabel} ${u.userName} (${u.email})?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: `Yes, ${actionLabel}`,
      cancelButtonText: "Cancel",
      confirmButtonColor: isCurrentlyActive ? "#f00000" : "#22c55e",
      background: "#18181b",
      color: "#f5f5f5",
    });

    if (!confirm.isConfirmed) return;

    try {
      await updateUserStatus(u._id, newStatus);
      showSuccessAlert(`User ${u.userName} status set to ${newStatus}.`);
      loadDashboardData();
    } catch (err: any) {
      showErrorAlert(
        err.response?.data?.message || `Failed to ${actionLabel} user.`,
      );
    }
  };

  const handleCreateAdmin = async (e: FormEvent) => {
    e.preventDefault();

    if (
      !adminForm.firstName.trim() ||
      !adminForm.userName.trim() ||
      !adminForm.email.trim() ||
      !adminForm.password
    ) {
      showWarningAlert("Please fill in all required fields.");
      return;
    }

    if (adminForm.password.length < 6) {
      showWarningAlert("Password must be at least 6 characters.");
      return;
    }

    if (adminForm.password !== adminForm.confirmPassword) {
      showWarningAlert("Passwords do not match.");
      return;
    }

    if (adminForm.contact && !/^\d{10}$/.test(adminForm.contact.trim())) {
      showWarningAlert("Contact number must be exactly 10 digits.");
      return;
    }

    try {
      setFormSubmitting(true);
      await createSystemAdmin({
        firstName: adminForm.firstName.trim(),
        userName: adminForm.userName.trim(),
        email: adminForm.email.trim(),
        contact: adminForm.contact.trim() || "0771234567",
        address: adminForm.address.trim() || "System Admin Office",
        password: adminForm.password,
      });

      showSuccessAlert(
        `Administrator account '${adminForm.userName}' created successfully!`,
      );

      setAdminForm({
        firstName: "",
        userName: "",
        email: "",
        contact: "",
        address: "",
        password: "",
        confirmPassword: "",
      });

      // Reload users and switch to users tab
      await loadDashboardData();
      setActiveTab("users");
    } catch (err: any) {
      showErrorAlert(
        err.response?.data?.message || "Failed to create administrator.",
      );
    } finally {
      setFormSubmitting(false);
    }
  };

  // KPIs
  const totalUsers = users.length;
  const adminCount = users.filter(
    (u) => (u.userRole || "").toLowerCase() === "admin",
  ).length;
  const ownerCount = users.filter(
    (u) => (u.userRole || "").toLowerCase() === "owner",
  ).length;
  const customerCount = users.filter(
    (u) =>
      (u.userRole || "").toLowerCase() !== "owner" &&
      (u.userRole || "").toLowerCase() !== "admin",
  ).length;
  const activeUsersCount = users.filter(
    (u) => (u.userStatus || "").toUpperCase() === "ACTIVE",
  ).length;
  const pendingOwners = users.filter(
    (u) =>
      (u.userRole || "").toLowerCase() === "owner" &&
      (u.userStatus || "").toUpperCase() === "PENDING",
  );
  const totalStations = stations.length;

  // Filtered Users
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      (u.userName || "").toLowerCase().includes(searchUser.toLowerCase()) ||
      (u.firstName || "").toLowerCase().includes(searchUser.toLowerCase()) ||
      (u.email || "").toLowerCase().includes(searchUser.toLowerCase());

    const matchesRole =
      roleFilter === "all"
        ? true
        : roleFilter === "pending"
        ? (u.userRole || "").toLowerCase() === "owner" &&
          (u.userStatus || "").toUpperCase() === "PENDING"
        : (u.userRole || "").toLowerCase() === roleFilter.toLowerCase();

    return matchesSearch && matchesRole;
  });

  // Filtered Stations
  const filteredStations = stations.filter((s) => {
    return (
      (s.stationName || "")
        .toLowerCase()
        .includes(searchStation.toLowerCase()) ||
      (s.location || "").toLowerCase().includes(searchStation.toLowerCase()) ||
      (s.contactNumber || "").includes(searchStation)
    );
  });

  return (
    <div className="admin-layout">
      {/* Top Navbar */}
      <header className="admin-navbar">
        <div className="admin-brand">
          <div className="admin-logo-icon">
            <FaGasPump />
          </div>
          <div className="admin-brand-info">
            <h1>
              PumpCheck
              <span className="admin-brand-badge">Admin Portal</span>
            </h1>
            <p>Centralized Fuel & User Management System</p>
          </div>
        </div>

        <div className="admin-nav-actions">
          <div className="admin-system-health">
            <span className="health-dot"></span>
            <span>Live System</span>
          </div>

          <div className="admin-profile-pill">
            <div className="admin-avatar">
              {user?.username?.slice(0, 2).toUpperCase() || "AD"}
            </div>
            <div className="admin-profile-meta">
              <span className="admin-profile-name">
                {user?.username || "Administrator"}
              </span>
              <span className="admin-profile-role">System Admin</span>
            </div>
          </div>

          <button
            className="admin-logout-btn"
            onClick={handleLogout}
            title="Log Out"
          >
            <FaSignOutAlt />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="admin-container">
        {/* Welcome Banner */}
        <section className="admin-banner">
          <div className="admin-banner-text">
            <h2>Welcome back, {user?.username || "Admin"} 👋</h2>
            <p>
              Manage fuel stations, verify owner payments, activate pending
              accounts, and monitor system users.
            </p>
          </div>
          <div className="admin-banner-actions">
            <button
              className="admin-action-btn admin-action-btn--secondary"
              onClick={loadDashboardData}
              disabled={loading}
              title="Refresh data"
            >
              <FaSyncAlt className={loading ? "fa-spin" : ""} />
              <span>Refresh</span>
            </button>
            <button
              className="admin-action-btn admin-action-btn--primary"
              onClick={() => setActiveTab("addAdmin")}
            >
              <FaPlus />
              <span>Add New Admin</span>
            </button>
          </div>
        </section>

        {/* Top KPI Cards */}
        <section className="admin-kpis">
          <div className="admin-kpi-card">
            <div className="kpi-icon-wrap kpi-icon-users">
              <FaUsers />
            </div>
            <div className="kpi-label">Total Registered Users</div>
            <div className="kpi-value">{totalUsers}</div>
            <div className="kpi-sub">
              {customerCount} Drivers · {ownerCount} Owners
            </div>
          </div>

          {/* Pending Owner Approvals KPI Card */}
          <div
            className="admin-kpi-card kpi-card-clickable"
            onClick={() => {
              setActiveTab("users");
              setRoleFilter("pending");
            }}
            title="Click to view pending station owners"
          >
            <div className="kpi-icon-wrap kpi-icon-pending">
              <FaClock />
            </div>
            <div className="kpi-label">Pending Owner Approvals</div>
            <div className="kpi-value" style={{ color: "#f59e0b" }}>
              {pendingOwners.length}
            </div>
            <div className="kpi-sub">
              {pendingOwners.length > 0
                ? "Station owners awaiting activation"
                : "No pending requests"}
            </div>
          </div>

          <div className="admin-kpi-card">
            <div className="kpi-icon-wrap kpi-icon-stations">
              <MdLocalGasStation />
            </div>
            <div className="kpi-label">Filling Stations</div>
            <div className="kpi-value">{totalStations}</div>
            <div className="kpi-sub">Registered fuel stations</div>
          </div>

          <div className="admin-kpi-card">
            <div className="kpi-icon-wrap kpi-icon-admins">
              <FaUserShield />
            </div>
            <div className="kpi-label">System Admins</div>
            <div className="kpi-value">{adminCount}</div>
            <div className="kpi-sub">Authorized admin accounts</div>
          </div>

          <div className="admin-kpi-card">
            <div className="kpi-icon-wrap kpi-icon-active">
              <FaUserCheck />
            </div>
            <div className="kpi-label">Active Users</div>
            <div className="kpi-value">{activeUsersCount}</div>
            <div className="kpi-sub">Accounts in ACTIVE status</div>
          </div>
        </section>

        {/* Tab Navigation */}
        <nav className="admin-tabs" aria-label="Admin Navigation Tabs">
          <button
            className={`admin-tab ${activeTab === "overview" ? "is-active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            <MdDashboard />
            <span>Overview</span>
          </button>
          <button
            className={`admin-tab ${activeTab === "users" ? "is-active" : ""}`}
            onClick={() => setActiveTab("users")}
          >
            <MdPeople />
            <span>
              Manage Users ({users.length})
              {pendingOwners.length > 0 && (
                <span
                  style={{
                    marginLeft: "6px",
                    background: "#f59e0b",
                    color: "#000",
                    fontSize: "11px",
                    fontWeight: 700,
                    padding: "2px 7px",
                    borderRadius: "99px",
                  }}
                >
                  {pendingOwners.length} PENDING
                </span>
              )}
            </span>
          </button>
          <button
            className={`admin-tab ${activeTab === "stations" ? "is-active" : ""}`}
            onClick={() => setActiveTab("stations")}
          >
            <FaBuilding />
            <span>Filling Stations ({stations.length})</span>
          </button>
          <button
            className={`admin-tab ${activeTab === "addAdmin" ? "is-active" : ""}`}
            onClick={() => setActiveTab("addAdmin")}
          >
            <MdAdminPanelSettings />
            <span>Add Admin</span>
          </button>
        </nav>

        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <section className="admin-card-section">
            <div className="section-header">
              <div className="section-header-title">
                <h3>System Overview & Quick Insights</h3>
                <p>High-level view of platform participants and resources</p>
              </div>
            </div>

            <div style={{ padding: "32px 28px" }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                  gap: "24px",
                }}
              >
                {/* Role Distribution Card */}
                <div
                  style={{
                    background: "#121215",
                    border: "1px solid #29292e",
                    borderRadius: "16px",
                    padding: "24px",
                  }}
                >
                  <h4
                    style={{
                      margin: "0 0 16px",
                      fontSize: "16px",
                      fontWeight: 700,
                    }}
                  >
                    User Role Breakdown
                  </h4>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "14px",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "13px",
                          marginBottom: "6px",
                        }}
                      >
                        <span>Drivers / Customers</span>
                        <span style={{ fontWeight: 700 }}>
                          {customerCount} users
                        </span>
                      </div>
                      <div
                        style={{
                          height: "8px",
                          background: "#27272a",
                          borderRadius: "99px",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${totalUsers ? (customerCount / totalUsers) * 100 : 0}%`,
                            background: "#3b82f6",
                            height: "100%",
                          }}
                        ></div>
                      </div>
                    </div>

                    <div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "13px",
                          marginBottom: "6px",
                        }}
                      >
                        <span>Station Owners</span>
                        <span style={{ fontWeight: 700 }}>
                          {ownerCount} users
                        </span>
                      </div>
                      <div
                        style={{
                          height: "8px",
                          background: "#27272a",
                          borderRadius: "99px",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${totalUsers ? (ownerCount / totalUsers) * 100 : 0}%`,
                            background: "#f59e0b",
                            height: "100%",
                          }}
                        ></div>
                      </div>
                    </div>

                    <div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "13px",
                          marginBottom: "6px",
                        }}
                      >
                        <span>System Administrators</span>
                        <span style={{ fontWeight: 700 }}>
                          {adminCount} users
                        </span>
                      </div>
                      <div
                        style={{
                          height: "8px",
                          background: "#27272a",
                          borderRadius: "99px",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${totalUsers ? (adminCount / totalUsers) * 100 : 0}%`,
                            background: "#8b5cf6",
                            height: "100%",
                          }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick Shortcuts Card */}
                <div
                  style={{
                    background: "#121215",
                    border: "1px solid #29292e",
                    borderRadius: "16px",
                    padding: "24px",
                  }}
                >
                  <h4
                    style={{
                      margin: "0 0 16px",
                      fontSize: "16px",
                      fontWeight: 700,
                    }}
                  >
                    Administrative Actions
                  </h4>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                    }}
                  >
                    <button
                      className="admin-action-btn admin-action-btn--secondary"
                      style={{ justifyContent: "flex-start", width: "100%" }}
                      onClick={() => {
                        setActiveTab("users");
                        setRoleFilter("pending");
                      }}
                    >
                      <FaClock style={{ color: "#f59e0b" }} />
                      <span>
                        Review Pending Station Owners ({pendingOwners.length})
                      </span>
                    </button>
                    <button
                      className="admin-action-btn admin-action-btn--secondary"
                      style={{ justifyContent: "flex-start", width: "100%" }}
                      onClick={() => setActiveTab("stations")}
                    >
                      <FaBuilding />
                      <span>Audit Registered Filling Stations</span>
                    </button>
                    <button
                      className="admin-action-btn admin-action-btn--primary"
                      style={{ justifyContent: "flex-start", width: "100%" }}
                      onClick={() => setActiveTab("addAdmin")}
                    >
                      <FaPlus />
                      <span>Create New System Administrator</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 2: USER MANAGEMENT */}
        {activeTab === "users" && (
          <section className="admin-card-section">
            <div className="section-header">
              <div className="section-header-title">
                <h3>User Accounts Directory</h3>
                <p>
                  Search and manage status across all system users and roles
                </p>
              </div>

              <div className="section-filters">
                <div className="search-input-wrap">
                  <FaSearch className="search-icon" />
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Search by name, username, email..."
                    value={searchUser}
                    onChange={(e) => setSearchUser(e.target.value)}
                  />
                </div>

                <select
                  className="filter-select"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                >
                  <option value="all">All Roles</option>
                  <option value="pending">
                    ⏳ Pending Approvals ({pendingOwners.length})
                  </option>
                  <option value="admin">Administrators</option>
                  <option value="owner">Station Owners</option>
                  <option value="customer">Drivers / Customers</option>
                </select>
              </div>
            </div>

            <div className="admin-table-wrap">
              {filteredUsers.length === 0 ? (
                <div className="empty-state">
                  <FaUsers />
                  <p>No user accounts matched your search criteria.</p>
                </div>
              ) : (
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Contact & Email</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Payment</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => {
                      const roleClass = (u.userRole || "").toLowerCase();
                      const statusUpper = (u.userStatus || "").toUpperCase();
                      const isPending = statusUpper === "PENDING";
                      const isActive = statusUpper === "ACTIVE";
                      const isPaid =
                        u.paymentStatus === "SUCCESS" ||
                        u.paymentStatus === "APPROVED";

                      return (
                        <tr key={u._id}>
                          <td>
                            <div className="user-cell">
                              <div className="user-avatar-sm">
                                {u.userName?.slice(0, 2).toUpperCase() || "US"}
                              </div>
                              <div>
                                <div className="user-name-title">
                                  {u.firstName || u.userName}
                                </div>
                                <div className="user-name-sub">
                                  @{u.userName}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div>{u.email}</div>
                            <div
                              style={{
                                color: "var(--admin-muted)",
                                fontSize: "12px",
                              }}
                            >
                              {u.contact || "—"}
                            </div>
                          </td>
                          <td>
                            <span className={`role-badge role-badge--${roleClass}`}>
                              {u.userRole}
                            </span>
                          </td>
                          <td>
                            {isPending ? (
                              <span className="status-badge status-badge--pending">
                                <span className="status-dot"></span>
                                Pending Approval
                              </span>
                            ) : isActive ? (
                              <span className="status-badge status-badge--active">
                                <span className="status-dot"></span>
                                Active
                              </span>
                            ) : (
                              <span className="status-badge status-badge--inactive">
                                <span className="status-dot"></span>
                                Inactive
                              </span>
                            )}
                          </td>
                          <td>
                            {roleClass === "owner" ? (
                              isPaid ? (
                                <span className="payment-badge payment-badge--success">
                                  ✓ Rs. 500 Paid
                                </span>
                              ) : (
                                <span className="payment-badge payment-badge--pending">
                                  ⏳ Rs. 500 Pending
                                </span>
                              )
                            ) : (
                              <span className="payment-badge payment-badge--none">
                                — No Payment
                              </span>
                            )}
                          </td>
                          <td>
                            {roleClass === "admin" ? (
                              <span
                                style={{
                                  fontSize: "12px",
                                  color: "var(--admin-muted)",
                                }}
                              >
                                Protected
                              </span>
                            ) : isPending ? (
                              <button
                                className="table-btn table-btn--approve"
                                onClick={() => handleApproveOwner(u)}
                                title="Approve station owner and activate their login"
                              >
                                <FaCheckCircle />
                                <span>Approve & Activate</span>
                              </button>
                            ) : isActive ? (
                              <button
                                className="table-btn table-btn--deactivate"
                                onClick={() => handleToggleStatus(u)}
                                title="Deactivate user account"
                              >
                                <FaTimesCircle />
                                <span>Deactivate</span>
                              </button>
                            ) : (
                              <button
                                className="table-btn table-btn--activate"
                                onClick={() => handleToggleStatus(u)}
                                title="Re-activate user account"
                              >
                                <FaUserCheck />
                                <span>Re-Activate</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        )}

        {/* TAB 3: FILLING STATIONS */}
        {activeTab === "stations" && (
          <section className="admin-card-section">
            <div className="section-header">
              <div className="section-header-title">
                <h3>Registered Fuel Stations</h3>
                <p>Stations registered across all districts and owners</p>
              </div>

              <div className="section-filters">
                <div className="search-input-wrap">
                  <FaSearch className="search-icon" />
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Search by station name, location, contact..."
                    value={searchStation}
                    onChange={(e) => setSearchStation(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="admin-table-wrap">
              {filteredStations.length === 0 ? (
                <div className="empty-state">
                  <MdLocalGasStation />
                  <p>No filling stations found.</p>
                </div>
              ) : (
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Station Name</th>
                      <th>Location / City</th>
                      <th>Contact Number</th>
                      <th>Open Hours</th>
                      <th>Owner ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStations.map((s) => (
                      <tr key={s._id}>
                        <td>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "10px",
                            }}
                          >
                            <div
                              style={{
                                color: "#f59e0b",
                                fontSize: "18px",
                              }}
                            >
                              <FaGasPump />
                            </div>
                            <span style={{ fontWeight: 700 }}>
                              {s.stationName}
                            </span>
                          </div>
                        </td>
                        <td>{s.location || "Location not set"}</td>
                        <td>{s.contactNumber || "—"}</td>
                        <td>{s.openHours || "24 Hours"}</td>
                        <td>
                          <code
                            style={{
                              fontSize: "11px",
                              background: "#202024",
                              padding: "2px 6px",
                              borderRadius: "4px",
                            }}
                          >
                            {typeof s.userId === "string"
                              ? s.userId
                              : s.userId?._id || "—"}
                          </code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        )}

        {/* TAB 4: ADD ADMINISTRATOR */}
        {activeTab === "addAdmin" && (
          <section className="admin-card-section">
            <div className="section-header">
              <div className="section-header-title">
                <h3>Add New System Administrator</h3>
                <p>
                  Provision an administrative user with full system management
                  access
                </p>
              </div>
            </div>

            <div className="admin-form-wrap">
              <form onSubmit={handleCreateAdmin}>
                <div className="admin-form-grid">
                  <div className="admin-form-field">
                    <label>First Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Ruwan"
                      value={adminForm.firstName}
                      onChange={(e) =>
                        setAdminForm({
                          ...adminForm,
                          firstName: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="admin-form-field">
                    <label>Username *</label>
                    <input
                      type="text"
                      placeholder="e.g. admin_ruwan"
                      value={adminForm.userName}
                      onChange={(e) =>
                        setAdminForm({
                          ...adminForm,
                          userName: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="admin-form-field form-full-width">
                    <label>Email Address *</label>
                    <input
                      type="email"
                      placeholder="e.g. ruwan@pumpcheck.lk"
                      value={adminForm.email}
                      onChange={(e) =>
                        setAdminForm({
                          ...adminForm,
                          email: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="admin-form-field">
                    <label>Contact Phone (10 digits)</label>
                    <input
                      type="tel"
                      placeholder="0771234567"
                      value={adminForm.contact}
                      onChange={(e) =>
                        setAdminForm({
                          ...adminForm,
                          contact: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="admin-form-field">
                    <label>Office Address</label>
                    <input
                      type="text"
                      placeholder="e.g. Head Office, Colombo 03"
                      value={adminForm.address}
                      onChange={(e) =>
                        setAdminForm({
                          ...adminForm,
                          address: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="admin-form-field">
                    <label>Password *</label>
                    <input
                      type="password"
                      placeholder="Minimum 6 characters"
                      value={adminForm.password}
                      onChange={(e) =>
                        setAdminForm({
                          ...adminForm,
                          password: e.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="admin-form-field">
                    <label>Confirm Password *</label>
                    <input
                      type="password"
                      placeholder="Re-enter password"
                      value={adminForm.confirmPassword}
                      onChange={(e) =>
                        setAdminForm({
                          ...adminForm,
                          confirmPassword: e.target.value,
                        })
                      }
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="admin-submit-btn"
                  disabled={formSubmitting}
                >
                  <MdAdminPanelSettings style={{ fontSize: "20px" }} />
                  <span>
                    {formSubmitting
                      ? "Creating Administrator..."
                      : "Create Administrator Account"}
                  </span>
                </button>
              </form>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default AdminDashboard;
