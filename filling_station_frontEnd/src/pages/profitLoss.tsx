import { useEffect, useState, type FormEvent } from "react";
import "../pages/profitLoss.css";
import { SideBar } from "./sidebar";
import {
  type ProfitLossSummary,
  fetchProfitLossSummary,
  createExpense,
  createSale,
  removeExpense,
  removeSale,
} from "../services/financeService";
import {
  showSuccessAlert,
  showErrorAlert,
  showWarningAlert,
} from "../services/alertService";

import {
  FaPlus,
  FaMinus,
  FaChartLine,
  FaMoneyBillWave,
  FaGasPump,
  FaReceipt,
  FaSyncAlt,
  FaTimes,
  FaTrash,
  FaSearch,
} from "react-icons/fa";
import { MdTrendingUp, MdTrendingDown } from "react-icons/md";
import Swal from "sweetalert2";

const EXPENSE_CATEGORIES = [
  "Staff Wages",
  "Electricity & Utilities",
  "Maintenance & Repairs",
  "Fuel Transport & Delivery",
  "Licenses & Taxes",
  "Rent & Lease",
  "Equipment & Tools",
  "Office & Supplies",
  "Other",
];

const COMMON_FUELS = [
  "Petrol 92",
  "Petrol 95",
  "Auto Diesel",
  "Super Diesel",
  "Kerosene",
  "Lubricants & Oil",
  "Other Services",
];

const formatCurrency = (val: number) => {
  return "Rs. " + Number(val || 0).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const ProfitLoss = () => {
  const [summary, setSummary] = useState<ProfitLossSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedStationId, setSelectedStationId] = useState<string>("all");
  const [period, setPeriod] = useState<"daily" | "monthly" | "all">("daily");
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().slice(0, 10),
  );

  // Modals
  const [modalType, setModalType] = useState<"none" | "expense" | "sale">("none");
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Expense Form
  const [expenseForm, setExpenseForm] = useState({
    stationId: "",
    category: "Staff Wages",
    amount: "",
    title: "",
    date: new Date().toISOString().slice(0, 10),
    note: "",
  });

  // Sale Form
  const [saleForm, setSaleForm] = useState({
    stationId: "",
    fuelType: "Petrol 92",
    litersSold: "",
    sellingPricePerLiter: "",
    costPricePerLiter: "",
    totalRevenue: "",
    date: new Date().toISOString().slice(0, 10),
    note: "",
  });

  // Ledger table tab and search
  const [ledgerTab, setLedgerTab] = useState<"all" | "sales" | "expenses">("all");
  const [ledgerSearch, setLedgerSearch] = useState<string>("");

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await fetchProfitLossSummary(
        selectedStationId,
        period,
        selectedDate,
      );
      setSummary(data);

      // Pre-select first station if available
      if (data?.stations?.length && !expenseForm.stationId) {
        setExpenseForm((prev) => ({ ...prev, stationId: data.stations[0]._id }));
        setSaleForm((prev) => ({ ...prev, stationId: data.stations[0]._id }));
      }
    } catch (err: any) {
      console.error("Failed to load profit & loss data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedStationId, period, selectedDate]);

  // Open Expense Modal
  const openExpenseModal = () => {
    const defaultStation =
      selectedStationId !== "all"
        ? selectedStationId
        : summary?.stations?.[0]?._id || "";
    setExpenseForm({
      stationId: defaultStation,
      category: "Staff Wages",
      amount: "",
      title: "",
      date: selectedDate,
      note: "",
    });
    setModalType("expense");
  };

  // Open Sale Modal
  const openSaleModal = () => {
    const defaultStation =
      selectedStationId !== "all"
        ? selectedStationId
        : summary?.stations?.[0]?._id || "";
    setSaleForm({
      stationId: defaultStation,
      fuelType: "Petrol 92",
      litersSold: "",
      sellingPricePerLiter: "",
      costPricePerLiter: "",
      totalRevenue: "",
      date: selectedDate,
      note: "",
    });
    setModalType("sale");
  };

  // Submit Expense
  const handleExpenseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!expenseForm.stationId || !expenseForm.amount || !expenseForm.title) {
      showWarningAlert("Please select a station, enter a title, and specify the amount.");
      return;
    }

    try {
      setSubmitting(true);
      await createExpense({
        stationId: expenseForm.stationId,
        category: expenseForm.category,
        amount: Number(expenseForm.amount),
        title: expenseForm.title.trim(),
        date: expenseForm.date,
        note: expenseForm.note.trim(),
      });
      showSuccessAlert("Expense recorded successfully!");
      setModalType("none");
      loadData();
    } catch (err: any) {
      showErrorAlert(err.response?.data?.message || "Failed to record expense.");
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Sale
  const handleSaleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!saleForm.stationId || !saleForm.fuelType) {
      showWarningAlert("Please select a station and fuel type.");
      return;
    }

    const liters = Number(saleForm.litersSold) || 0;
    const sellPrice = Number(saleForm.sellingPricePerLiter) || 0;
    const costPrice = Number(saleForm.costPricePerLiter) || 0;
    const calcRev = saleForm.totalRevenue ? Number(saleForm.totalRevenue) : liters * sellPrice;
    const calcCost = liters * costPrice;

    if (calcRev <= 0) {
      showWarningAlert("Please enter valid liters sold and selling price, or direct revenue.");
      return;
    }

    try {
      setSubmitting(true);
      await createSale({
        stationId: saleForm.stationId,
        fuelType: saleForm.fuelType,
        litersSold: liters,
        sellingPricePerLiter: sellPrice,
        costPricePerLiter: costPrice,
        totalRevenue: calcRev,
        totalCost: calcCost,
        date: saleForm.date,
        note: saleForm.note.trim(),
      });
      showSuccessAlert("Daily sales recorded successfully!");
      setModalType("none");
      loadData();
    } catch (err: any) {
      showErrorAlert(err.response?.data?.message || "Failed to record sales.");
    } finally {
      setSubmitting(false);
    }
  };

  // Delete transaction
  const handleDeleteEntry = async (id: string, type: "sale" | "expense", title: string) => {
    const confirm = await Swal.fire({
      title: `Delete ${type === "sale" ? "Sales Record" : "Expense"}?`,
      text: `Are you sure you want to delete '${title}'?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#ef4444",
      background: "#18181b",
      color: "#f5f5f5",
    });

    if (!confirm.isConfirmed) return;

    try {
      if (type === "sale") {
        await removeSale(id);
      } else {
        await removeExpense(id);
      }
      showSuccessAlert("Entry deleted successfully.");
      loadData();
    } catch (err: any) {
      showErrorAlert(err.response?.data?.message || "Failed to delete entry.");
    }
  };

  const metrics = summary?.metrics || {
    totalRevenue: 0,
    totalFuelCost: 0,
    totalExpenses: 0,
    grossProfit: 0,
    netProfitLoss: 0,
    status: "PROFIT",
    profitMargin: 0,
    totalLitersSold: 0,
    salesCount: 0,
    expensesCount: 0,
  };

  const isProfit = metrics.netProfitLoss >= 0;

  // Build combined ledger
  const allLedger = [
    ...(summary?.recentSales || []).map((s) => ({
      _id: s._id,
      date: s.date,
      stationName: s.station?.stationName || "Station",
      type: "sale" as const,
      detail: `${s.fuelType} (${s.litersSold} L)`,
      amount: s.totalRevenue,
      cost: s.totalCost,
      note: s.note,
    })),
    ...(summary?.recentExpenses || []).map((e) => ({
      _id: e._id,
      date: e.date,
      stationName: e.station?.stationName || "Station",
      type: "expense" as const,
      detail: `${e.category}: ${e.title}`,
      amount: e.amount,
      cost: 0,
      note: e.note,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const filteredLedger = allLedger.filter((item) => {
    const matchesTab =
      ledgerTab === "all" ? true : ledgerTab === "sales" ? item.type === "sale" : item.type === "expense";
    const matchesSearch =
      item.detail.toLowerCase().includes(ledgerSearch.toLowerCase()) ||
      item.stationName.toLowerCase().includes(ledgerSearch.toLowerCase());
    return matchesTab && matchesSearch;
  });

  return (
    <div className="pl-page">
      <SideBar />

      <main className="pl-main">
        {/* Header Bar */}
        <header className="pl-header">
          <div className="pl-title-group">
            <h1>
              Financials & Profit / Loss
              <span className="pl-title-badge">Station Accounting</span>
            </h1>
            <p>Track daily & monthly revenue, operational expenses, and net profit per registered station.</p>
          </div>

          {/* Controls: Station Switcher & Period Switcher */}
          <div className="pl-controls">
            {/* Station Dropdown */}
            <select
              className="pl-select"
              value={selectedStationId}
              onChange={(e) => setSelectedStationId(e.target.value)}
              title="Filter by registered station"
            >
              <option value="all">🏢 All My Stations ({summary?.stations?.length || 0})</option>
              {summary?.stations?.map((st) => (
                <option key={st._id} value={st._id}>
                  ⛽ {st.stationName}
                </option>
              ))}
            </select>

            {/* Daily / Monthly Toggle */}
            <div className="pl-period-toggle">
              <button
                type="button"
                className={`pl-toggle-btn ${period === "daily" ? "is-active" : ""}`}
                onClick={() => setPeriod("daily")}
              >
                Daily View
              </button>
              <button
                type="button"
                className={`pl-toggle-btn ${period === "monthly" ? "is-active" : ""}`}
                onClick={() => setPeriod("monthly")}
              >
                Monthly View
              </button>
              <button
                type="button"
                className={`pl-toggle-btn ${period === "all" ? "is-active" : ""}`}
                onClick={() => setPeriod("all")}
              >
                All Time
              </button>
            </div>

            {/* Date Picker */}
            {period !== "all" && (
              <input
                type="date"
                className="pl-date-input"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                title="Select Date"
              />
            )}

            <button
              className="pl-btn pl-btn--secondary"
              onClick={loadData}
              disabled={loading}
              title="Refresh"
            >
              <FaSyncAlt className={loading ? "fa-spin" : ""} />
            </button>
          </div>
        </header>

        {/* Action Buttons Bar */}
        <div className="pl-action-bar">
          <div className="pl-action-buttons">
            <button
              className="pl-btn pl-btn--primary"
              onClick={openSaleModal}
            >
              <FaPlus />
              <span>Record Daily Sales / Revenue</span>
            </button>

            <button
              className="pl-btn pl-btn--danger"
              onClick={openExpenseModal}
            >
              <FaMinus />
              <span>Record Expense</span>
            </button>
          </div>

          <div style={{ fontSize: "13px", color: "var(--pl-muted)" }}>
            Showing data for:{" "}
            <strong style={{ color: "var(--pl-text)" }}>
              {selectedStationId === "all"
                ? "All Registered Stations"
                : summary?.stations?.find((s) => s._id === selectedStationId)?.stationName || "Selected Station"}
            </strong>{" "}
            ({period === "daily" ? `Date: ${selectedDate}` : period === "monthly" ? `Month: ${selectedDate.slice(0, 7)}` : "All Time"})
          </div>
        </div>

        {/* HERO CARD: NET PROFIT OR LOSS BANNER */}
        <section
          className={`pl-hero-card ${isProfit ? "pl-hero-card--profit" : "pl-hero-card--loss"}`}
        >
          <div className="pl-hero-info">
            <div className="pl-hero-tag">
              {isProfit ? <MdTrendingUp style={{ fontSize: "18px" }} /> : <MdTrendingDown style={{ fontSize: "18px" }} />}
              <span>{isProfit ? "NET PROFIT (SURPLUS)" : "NET LOSS (DEFICIT)"}</span>
            </div>

            <div className="pl-hero-amount">
              {isProfit ? "+" : "-"}
              {formatCurrency(Math.abs(metrics.netProfitLoss))}
            </div>

            <div className="pl-hero-desc">
              {isProfit
                ? `Station operating at an estimated ${metrics.profitMargin}% net margin after deducting fuel stock purchase costs and operational expenses.`
                : "Operational expenses and fuel purchase costs exceeded sales revenue for this period."}
            </div>
          </div>

          <div className="pl-hero-stats">
            <div className="pl-hero-stat-item">
              <span className="pl-hero-stat-label">Gross Margin</span>
              <span className="pl-hero-stat-val" style={{ color: isProfit ? "#4ade80" : "#f87171" }}>
                {metrics.profitMargin}%
              </span>
            </div>
            <div className="pl-hero-stat-item">
              <span className="pl-hero-stat-label">Liters Dispensed</span>
              <span className="pl-hero-stat-val">
                {metrics.totalLitersSold.toLocaleString()} L
              </span>
            </div>
            <div className="pl-hero-stat-item">
              <span className="pl-hero-stat-label">Transactions</span>
              <span className="pl-hero-stat-val">
                {metrics.salesCount + metrics.expensesCount} Entries
              </span>
            </div>
          </div>
        </section>

        {/* 4 CORE KPI CARDS */}
        <section className="pl-kpis">
          <div className="pl-kpi-card">
            <div className="pl-kpi-header">
              <span className="pl-kpi-label">Gross Revenue (Sales)</span>
              <div className="pl-kpi-icon pl-kpi-icon--revenue">
                <FaMoneyBillWave />
              </div>
            </div>
            <div className="pl-kpi-value">{formatCurrency(metrics.totalRevenue)}</div>
            <div className="pl-kpi-sub">{metrics.salesCount} fuel sales records</div>
          </div>

          <div className="pl-kpi-card">
            <div className="pl-kpi-header">
              <span className="pl-kpi-label">Fuel Purchase Cost (COGS)</span>
              <div className="pl-kpi-icon pl-kpi-icon--cost">
                <FaGasPump />
              </div>
            </div>
            <div className="pl-kpi-value">{formatCurrency(metrics.totalFuelCost)}</div>
            <div className="pl-kpi-sub">Cost of fuel delivered to station</div>
          </div>

          <div className="pl-kpi-card">
            <div className="pl-kpi-header">
              <span className="pl-kpi-label">Operational Expenses</span>
              <div className="pl-kpi-icon pl-kpi-icon--expense">
                <FaReceipt />
              </div>
            </div>
            <div className="pl-kpi-value">{formatCurrency(metrics.totalExpenses)}</div>
            <div className="pl-kpi-sub">{metrics.expensesCount} bills & expense items</div>
          </div>

          <div className="pl-kpi-card">
            <div className="pl-kpi-header">
              <span className="pl-kpi-label">Gross Profit (Pre-Expenses)</span>
              <div className="pl-kpi-icon pl-kpi-icon--profit">
                <FaChartLine />
              </div>
            </div>
            <div className="pl-kpi-value">{formatCurrency(metrics.grossProfit)}</div>
            <div className="pl-kpi-sub">Revenue minus fuel purchase cost</div>
          </div>
        </section>

        {/* TWO-COLUMN ANALYTICS SECTION */}
        <section className="pl-insights-grid">
          {/* Expenses Breakdown */}
          <div className="pl-section-box">
            <div className="pl-section-header">
              <h3>Expenses Breakdown</h3>
              <span>Total: {formatCurrency(metrics.totalExpenses)}</span>
            </div>

            {Object.keys(summary?.expenseBreakdown || {}).length === 0 ? (
              <p style={{ color: "var(--pl-muted)", textAlign: "center", padding: "24px 0" }}>
                No expenses logged for this period.
              </p>
            ) : (
              <div className="pl-cat-list">
                {Object.entries(summary?.expenseBreakdown || {}).map(([cat, amt]) => {
                  const pct = metrics.totalExpenses > 0 ? (amt / metrics.totalExpenses) * 100 : 0;
                  return (
                    <div key={cat} className="pl-cat-item">
                      <div className="pl-cat-row">
                        <span className="pl-cat-name">{cat}</span>
                        <span className="pl-cat-amount">
                          {formatCurrency(amt)} ({pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="pl-progress-track">
                        <div
                          className="pl-progress-fill"
                          style={{
                            width: `${pct}%`,
                            background:
                              cat === "Staff Wages"
                                ? "#3b82f6"
                                : cat === "Electricity & Utilities"
                                ? "#f59e0b"
                                : cat === "Fuel Transport & Delivery"
                                ? "#8b5cf6"
                                : "#ef4444",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Fuel Sales & Margins Breakdown */}
          <div className="pl-section-box">
            <div className="pl-section-header">
              <h3>Fuel Sales & Volume</h3>
              <span>{metrics.totalLitersSold.toLocaleString()} Liters Total</span>
            </div>

            {Object.keys(summary?.fuelSalesBreakdown || {}).length === 0 ? (
              <p style={{ color: "var(--pl-muted)", textAlign: "center", padding: "24px 0" }}>
                No fuel sales logged for this period.
              </p>
            ) : (
              <table className="pl-fuel-table">
                <thead>
                  <tr>
                    <th>Fuel / Item</th>
                    <th>Volume</th>
                    <th>Revenue</th>
                    <th>Gross Margin</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(summary?.fuelSalesBreakdown || {}).map(([fuel, data]) => (
                    <tr key={fuel}>
                      <td>
                        <span className="pl-fuel-badge">{fuel}</span>
                      </td>
                      <td>{data.liters.toLocaleString()} L</td>
                      <td>{formatCurrency(data.revenue)}</td>
                      <td style={{ color: data.profit >= 0 ? "#4ade80" : "#f87171", fontWeight: 700 }}>
                        {formatCurrency(data.profit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* RECENT FINANCIAL ENTRIES / LEDGER TABLE */}
        <section className="pl-table-section">
          <div className="pl-table-header">
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700 }}>Financial Ledger</h3>
              <div className="pl-table-tabs">
                <button
                  className={`pl-table-tab ${ledgerTab === "all" ? "is-active" : ""}`}
                  onClick={() => setLedgerTab("all")}
                >
                  All ({allLedger.length})
                </button>
                <button
                  className={`pl-table-tab ${ledgerTab === "sales" ? "is-active" : ""}`}
                  onClick={() => setLedgerTab("sales")}
                >
                  Sales Only ({summary?.recentSales?.length || 0})
                </button>
                <button
                  className={`pl-table-tab ${ledgerTab === "expenses" ? "is-active" : ""}`}
                  onClick={() => setLedgerTab("expenses")}
                >
                  Expenses Only ({summary?.recentExpenses?.length || 0})
                </button>
              </div>
            </div>

            <div style={{ position: "relative", minWidth: "240px" }}>
              <FaSearch
                style={{
                  position: "absolute",
                  left: "12px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--pl-muted)",
                  fontSize: "12px",
                }}
              />
              <input
                type="text"
                placeholder="Search ledger entries..."
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                style={{
                  padding: "8px 12px 8px 32px",
                  background: "#111114",
                  border: "1px solid var(--pl-line)",
                  borderRadius: "8px",
                  color: "#fff",
                  fontSize: "12px",
                  outline: "none",
                  width: "100%",
                  boxSizing: "border-box",
                }}
              />
            </div>
          </div>

          <table className="pl-data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Station</th>
                <th>Type</th>
                <th>Details</th>
                <th>Amount (LKR)</th>
                <th>Notes</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredLedger.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: "32px", color: "var(--pl-muted)" }}>
                    No matching ledger entries found. Use "Record Daily Sales" or "Record Expense" to add entries.
                  </td>
                </tr>
              ) : (
                filteredLedger.map((row) => (
                  <tr key={row._id}>
                    <td>{new Date(row.date).toLocaleDateString()}</td>
                    <td style={{ fontWeight: 600 }}>{row.stationName}</td>
                    <td>
                      <span className={`pl-type-badge pl-type-badge--${row.type}`}>
                        {row.type === "sale" ? "Sales (Revenue)" : "Expense"}
                      </span>
                    </td>
                    <td>{row.detail}</td>
                    <td
                      style={{
                        fontWeight: 700,
                        color: row.type === "sale" ? "#4ade80" : "#f87171",
                      }}
                    >
                      {row.type === "sale" ? "+" : "-"}
                      {formatCurrency(row.amount)}
                    </td>
                    <td style={{ color: "var(--pl-muted)", fontSize: "12px" }}>{row.note || "—"}</td>
                    <td>
                      <button
                        className="pl-delete-btn"
                        onClick={() => handleDeleteEntry(row._id, row.type, row.detail)}
                        title="Delete entry"
                      >
                        <FaTrash />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      </main>

      {/* ==================== RECORD EXPENSE MODAL ==================== */}
      {modalType === "expense" && (
        <div className="pl-modal-overlay">
          <div className="pl-modal">
            <div className="pl-modal-header">
              <h3>Record Station Expense</h3>
              <button
                className="pl-modal-close"
                onClick={() => setModalType("none")}
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleExpenseSubmit}>
              <div className="pl-modal-body">
                <div className="pl-form-grid">
                  <div className="pl-field pl-form-full">
                    <label>Station *</label>
                    <select
                      value={expenseForm.stationId}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, stationId: e.target.value })
                      }
                      required
                    >
                      {summary?.stations?.map((st) => (
                        <option key={st._id} value={st._id}>
                          {st.stationName} ({st.stationAddress})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pl-field">
                    <label>Expense Category *</label>
                    <select
                      value={expenseForm.category}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, category: e.target.value })
                      }
                    >
                      {EXPENSE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pl-field">
                    <label>Amount (LKR) *</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 15000"
                      value={expenseForm.amount}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, amount: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="pl-field pl-form-full">
                    <label>Title / Description *</label>
                    <input
                      type="text"
                      placeholder="e.g. CEB Electricity Bill - November"
                      value={expenseForm.title}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, title: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="pl-field">
                    <label>Date</label>
                    <input
                      type="date"
                      value={expenseForm.date}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, date: e.target.value })
                      }
                    />
                  </div>

                  <div className="pl-field">
                    <label>Optional Notes</label>
                    <input
                      type="text"
                      placeholder="e.g. Paid via bank transfer"
                      value={expenseForm.note}
                      onChange={(e) =>
                        setExpenseForm({ ...expenseForm, note: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="pl-modal-footer">
                <button
                  type="button"
                  className="pl-btn pl-btn--secondary"
                  onClick={() => setModalType("none")}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="pl-btn pl-btn--danger"
                  disabled={submitting}
                >
                  {submitting ? "Saving..." : "Save Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== RECORD SALES MODAL ==================== */}
      {modalType === "sale" && (
        <div className="pl-modal-overlay">
          <div className="pl-modal">
            <div className="pl-modal-header">
              <h3>Record Daily Fuel Sales & Revenue</h3>
              <button
                className="pl-modal-close"
                onClick={() => setModalType("none")}
              >
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSaleSubmit}>
              <div className="pl-modal-body">
                <div className="pl-form-grid">
                  <div className="pl-field pl-form-full">
                    <label>Station *</label>
                    <select
                      value={saleForm.stationId}
                      onChange={(e) =>
                        setSaleForm({ ...saleForm, stationId: e.target.value })
                      }
                      required
                    >
                      {summary?.stations?.map((st) => (
                        <option key={st._id} value={st._id}>
                          {st.stationName} ({st.stationAddress})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pl-field">
                    <label>Fuel Type *</label>
                    <select
                      value={saleForm.fuelType}
                      onChange={(e) =>
                        setSaleForm({ ...saleForm, fuelType: e.target.value })
                      }
                    >
                      {COMMON_FUELS.map((fuel) => (
                        <option key={fuel} value={fuel}>
                          {fuel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pl-field">
                    <label>Date</label>
                    <input
                      type="date"
                      value={saleForm.date}
                      onChange={(e) =>
                        setSaleForm({ ...saleForm, date: e.target.value })
                      }
                    />
                  </div>

                  <div className="pl-field">
                    <label>Liters Dispensed / Sold</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 1200"
                      value={saleForm.litersSold}
                      onChange={(e) => {
                        const liters = e.target.value;
                        const sell = saleForm.sellingPricePerLiter;
                        setSaleForm({
                          ...saleForm,
                          litersSold: liters,
                          totalRevenue:
                            liters && sell ? String(Number(liters) * Number(sell)) : saleForm.totalRevenue,
                        });
                      }}
                    />
                  </div>

                  <div className="pl-field">
                    <label>Selling Price / Liter (LKR)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 370"
                      value={saleForm.sellingPricePerLiter}
                      onChange={(e) => {
                        const sell = e.target.value;
                        const liters = saleForm.litersSold;
                        setSaleForm({
                          ...saleForm,
                          sellingPricePerLiter: sell,
                          totalRevenue:
                            liters && sell ? String(Number(liters) * Number(sell)) : saleForm.totalRevenue,
                        });
                      }}
                    />
                  </div>

                  <div className="pl-field">
                    <label>Purchase / Cost Price / Liter (LKR)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 350 (CPSTL/CPC Price)"
                      value={saleForm.costPricePerLiter}
                      onChange={(e) =>
                        setSaleForm({ ...saleForm, costPricePerLiter: e.target.value })
                      }
                    />
                  </div>

                  <div className="pl-field">
                    <label>Total Revenue (LKR) *</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Auto-calculated or enter total"
                      value={saleForm.totalRevenue}
                      onChange={(e) =>
                        setSaleForm({ ...saleForm, totalRevenue: e.target.value })
                      }
                      required
                    />
                  </div>

                  <div className="pl-field pl-form-full">
                    <label>Notes</label>
                    <input
                      type="text"
                      placeholder="e.g. Morning Shift Dispenser readings"
                      value={saleForm.note}
                      onChange={(e) =>
                        setSaleForm({ ...saleForm, note: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="pl-modal-footer">
                <button
                  type="button"
                  className="pl-btn pl-btn--secondary"
                  onClick={() => setModalType("none")}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="pl-btn pl-btn--primary"
                  disabled={submitting}
                >
                  {submitting ? "Saving..." : "Save Sales Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfitLoss;
