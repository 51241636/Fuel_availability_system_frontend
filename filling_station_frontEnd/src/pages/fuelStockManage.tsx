import { useEffect, useState } from "react";
import "../pages/fuelStockManage.css";
import "./myStations.css";
import { SideBar } from "./sidebar";
import type {
  AvailableFuelDetailCount,
  UserStation,
} from "../interface/stationDetailInterface";
import { getUserStationDetail } from "../services/stationService";
import { FaGasPump, FaTrash, FaRobot, FaCheckCircle } from "react-icons/fa";
import type { FuelOption } from "./addStationMap";
import { UpdateFuelDetails } from "../services/fuelService";
import {
  confirmFuelDelete,
  showSuccessAlert,
  showErrorAlert,
  showWarningAlert,
  confirmDiscardChanges,
} from "../services/alertService";

const FuelStock = () => {
  const [userStation, setStation] = useState<UserStation[]>([]);
  const [fuelCountDetail, setFuelCountDetail] =
    useState<AvailableFuelDetailCount>({
      totalStock: 0,
      availableCount: 0,
      lowCount: 0,
      outOfStockCount: 0,
    });
  const [selectedStation, setSelectedStation] = useState<UserStation | null>(
    null,
  );
  const [selectedStationCopy, setSelectedStationCopy] =
    useState<UserStation | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedItems, setSelectedItems] = useState<FuelOption[]>([]);
  const [autoEntries, setAutoEntries] = useState<string[]>([]);
  const [showAutoToast, setShowAutoToast] = useState(false);

  useEffect(() => {
    const fetchStation = async () => {
      try {
        const response = await getUserStationDetail();
        setStation(response.data.station);
      } catch (error) {
        console.error("Failed to load station details:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchStation();
  }, []);

  useEffect(() => {
    if (!selectedStation?.fuels) {
      setFuelCountDetail({ totalStock: 0, availableCount: 0, lowCount: 0, outOfStockCount: 0 });
      return;
    }
    let totalStock = 0, availableCount = 0, lowCount = 0, outOfStockCount = 0;
    for (const fuelDt of selectedStation.fuels) {
      totalStock += Number(fuelDt.currentStock || 0);
      const percentage = fuelDt.tankCapacity > 0
        ? (fuelDt.currentStock / fuelDt.tankCapacity) * 100 : 0;
      if (percentage >= 75) availableCount++;
      else if (percentage > 1) lowCount++;
      else outOfStockCount++;
    }
    setFuelCountDetail({ totalStock, availableCount, lowCount, outOfStockCount });
    setSelectedItems(selectedStation.fuels as unknown as FuelOption[]);
  }, [selectedStation]);

  const discardBtn = async () => {
    if (!selectedStation) {
      await showWarningAlert("Please select a station first.");
      return;
    }
    const confirmed = await confirmDiscardChanges();
    if (!confirmed) return;
    setSelectedStation(selectedStationCopy);
    await showSuccessAlert("All unsaved changes have been discarded.");
  };

  const handleFieldChange = (fuelType: string, fieldDetail: string, fieldName: string) => {
    const fuelDetail = Number(fieldDetail) || 0;
    setSelectedStation((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        fuels: prev.fuels.map((fuel) =>
          fuel.fuelType === fuelType ? { ...fuel, [fieldName]: fuelDetail } : fuel,
        ),
      };
    });
  };

  const handleRemoveFuel = async (fuelType: string) => {
    const confirmed = await confirmFuelDelete(fuelType);
    if (!confirmed) return;
    setSelectedStation((prev) => {
      if (!prev) return prev;
      const updatedFuels = prev.fuels.filter((f) => f.fuelType !== fuelType);
      setSelectedItems(updatedFuels as unknown as FuelOption[]);
      return { ...prev, fuels: updatedFuels };
    });
  };

  const updateFuel = async () => {
    if (!selectedStation?._id) {
      showWarningAlert("Station ID not found.");
      return;
    }
    try {
      const result = await UpdateFuelDetails(selectedStation._id, selectedItems);
      setAutoEntries(result?.autoEntries || []);
      if (result?.autoEntries?.length > 0) {
        setShowAutoToast(true);
        setTimeout(() => setShowAutoToast(false), 8000);
      }
      await showSuccessAlert(
        result?.autoEntries?.length > 0
          ? `Fuel stock updated! 🤖 ${result.autoEntries.length} finance record(s) auto-generated.`
          : "Fuel stock details updated successfully."
      );
    } catch (error) {
      showErrorAlert("Unable to update fuel details. Please try again.");
    }
  };

  return (
    <div className="pump-dashboard">
      <SideBar />
      <main className="pump-main my-station-main">
        <div className="fuel-stock-container">
          {/* Header */}
          <div className="fuel-stock-header">
            <div>
              <h2>Fuel Stock</h2>
              <p>
                Update fuel availability &amp; prices. Stock changes are
                automatically recorded in your&nbsp;
                <strong style={{ color: "#22c55e" }}>Profit &amp; Loss</strong>&nbsp;ledger.
              </p>
            </div>
            <div className="header-actions">
              <button className="cancel-btn" onClick={discardBtn}>Discard</button>
              <button className="save-btn" onClick={updateFuel}>Save stock update</button>
            </div>
          </div>

          {/* Automation Banner */}
          <div style={{
            background: "linear-gradient(135deg, rgba(34,197,94,0.08), rgba(24,24,27,0.95))",
            border: "1px solid rgba(34,197,94,0.3)",
            borderRadius: "12px",
            padding: "0.9rem 1.2rem",
            marginBottom: "1.2rem",
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
          }}>
            <FaRobot style={{ color: "#22c55e", fontSize: "1.3rem", flexShrink: 0 }} />
            <div>
              <strong style={{ color: "#22c55e", fontSize: "0.85rem" }}>
                Auto Finance Recording Enabled
              </strong>
              <p style={{ margin: 0, fontSize: "0.78rem", color: "#9ca3af" }}>
                When stock <strong style={{ color: "#ef4444" }}>decreases</strong>: a <em>Sale</em> entry is auto-created in your P&amp;L ledger.
                When stock <strong style={{ color: "#22c55e" }}>increases</strong> (restocked): a <em>Fuel Transport &amp; Delivery</em> expense is auto-created.
                Set the <strong style={{ color: "#f59e0b" }}>Purchase Cost Price</strong> per litre on each fuel to enable accurate profit calculations.
              </p>
            </div>
          </div>

          {/* Auto-entries Toast */}
          {showAutoToast && autoEntries.length > 0 && (
            <div style={{
              background: "rgba(34,197,94,0.12)",
              border: "1px solid rgba(34,197,94,0.4)",
              borderRadius: "10px",
              padding: "1rem 1.2rem",
              marginBottom: "1rem",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
                <FaCheckCircle style={{ color: "#22c55e" }} />
                <strong style={{ color: "#22c55e", fontSize: "0.85rem" }}>
                  Auto-recorded in Finance Ledger
                </strong>
              </div>
              <ul style={{ margin: 0, paddingLeft: "1.2rem", fontSize: "0.8rem", color: "#d1fae5" }}>
                {autoEntries.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </div>
          )}

          {/* Summary Cards */}
          <div className="stock-summary">
            <div className="summary-card">
              <span>Total in stock</span>
              <h2>{fuelCountDetail.totalStock} <small>L</small></h2>
            </div>
            <div className="summary-card">
              <span>Available</span>
              <h2 className="green-text">{fuelCountDetail.availableCount}</h2>
            </div>
            <div className="summary-card">
              <span>Running low</span>
              <h2 className="yellow-text">{fuelCountDetail.lowCount}</h2>
            </div>
            <div className="summary-card">
              <span>Out of stock</span>
              <h2 className="red-text">{fuelCountDetail.outOfStockCount}</h2>
            </div>
          </div>

          <section className="station-selector">
            <div className="station-selector-heading">
              <div>
                <span className="station-section-kicker">WORKSPACE</span>
                <h2>My Stations</h2>
              </div>
              <span className="station-count">
                {userStation.length} station{userStation.length === 1 ? "" : "s"}
              </span>
            </div>

            {loading ? (
              <p className="station-selector-message">Loading your stations...</p>
            ) : userStation.length === 0 ? (
              <p className="station-selector-message">No stations registered yet.</p>
            ) : (
              <div className="station-selector-list">
                {userStation.map((item) => (
                  <button
                    key={item._id}
                    onClick={() => {
                      setSelectedStation(item);
                      setSelectedStationCopy({
                        ...item,
                        fuels: item.fuels.map((fuel) => ({ ...fuel })),
                      });
                      setShowAutoToast(false);
                      setAutoEntries([]);
                    }}
                    className={`station-selector-button ${selectedStation?._id === item._id ? "active" : ""}`}
                  >
                    <span className="station-selector-button-icon"><FaGasPump /></span>
                    <span className="station-selector-button-text">
                      <strong>{item.stationName}</strong>
                      <small>{item.stationAddress}</small>
                    </span>
                    <span className="station-selector-chevron">↗</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Fuel Cards */}
          <div className="fuel-cards-container">
            {selectedStation?.fuels.map((stationFuel) => {
              const percentage =
                stationFuel.tankCapacity > 0
                  ? Math.min(100, Math.round((stationFuel.currentStock / stationFuel.tankCapacity) * 100))
                  : 0;
              const margin =
                (Number(stationFuel.fuelPrice) || 0) - (Number((stationFuel as any).fuelCostPrice) || 0);

              return (
                <div className="fuel-card" key={stationFuel.fuelType}>
                  <div className="fuel-card-header">
                    <h3>{stationFuel.fuelType}</h3>
                    <span className={`status available ${percentage >= 75 ? "high-stock" : percentage >= 1 ? "low-stock" : "out-of-stock"}`}>
                      {percentage >= 75 ? "Available" : percentage >= 1 ? "Low-stock" : "Out of stock"}
                    </span>
                  </div>

                  <div className="fuel-content">
                    <div className="fuel-level-container">
                      <div className="fuel-level">
                        <div
                          className={`fuel-level-fill ${percentage >= 75 ? "high-stock" : percentage >= 1 ? "low-stock" : "out-of-stock"}`}
                          style={{ height: `${percentage}%` }}
                        />
                      </div>
                    </div>

                    <div className="fuel-inputs">
                      <label>Current stock (litres)</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={stationFuel.currentStock}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (value === "") { handleFieldChange(stationFuel.fuelType, "0", "currentStock"); return; }
                          const n = Number(value);
                          if (n >= 0 && n <= stationFuel.tankCapacity) {
                            handleFieldChange(stationFuel.fuelType, value, "currentStock");
                          } else {
                            showWarningAlert("Current stock cannot exceed the tank capacity.");
                          }
                        }}
                      />
                      <p className="capacity-text">{percentage}% of {stationFuel.tankCapacity} L capacity</p>

                      <label>Selling price per litre (Rs.)</label>
                      <input
                        type="number"
                        value={stationFuel.fuelPrice}
                        min="0"
                        step="1"
                        onChange={(e) => {
                          const value = e.target.value;
                          handleFieldChange(stationFuel.fuelType, value === "" || Number(value) < 0 ? "0" : value, "fuelPrice");
                        }}
                      />

                      {/* ── NEW: Purchase cost price field ── */}
                      <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginTop: "0.5rem" }}>
                        <FaRobot style={{ color: "#22c55e", fontSize: "0.75rem" }} />
                        Purchase cost price per litre (Rs.)
                        <span style={{
                          fontSize: "0.65rem", background: "rgba(34,197,94,0.15)",
                          color: "#22c55e", padding: "1px 6px", borderRadius: "4px", marginLeft: "4px"
                        }}>AUTO P&amp;L</span>
                      </label>
                      <input
                        type="number"
                        value={(stationFuel as any).fuelCostPrice || 0}
                        min="0"
                        step="1"
                        placeholder="Cost you paid per litre"
                        onChange={(e) => {
                          handleFieldChange(stationFuel.fuelType, e.target.value || "0", "fuelCostPrice");
                        }}
                      />

                      {/* Profit margin preview */}
                      {margin !== 0 && (
                        <p style={{
                          margin: "0.3rem 0 0",
                          fontSize: "0.75rem",
                          color: margin > 0 ? "#22c55e" : "#ef4444",
                          fontWeight: 600,
                        }}>
                          {margin > 0 ? "▲" : "▼"} Margin: Rs. {Math.abs(margin).toFixed(2)}/L
                          {margin > 0 ? " profit" : " loss"} per litre
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="delete-fuel-btn"
                    title="Remove fuel"
                    onClick={() => handleRemoveFuel(stationFuel.fuelType)}
                  >
                    <FaTrash />
                  </button>
                </div>
              );
            })}
            {!loading && selectedStation && selectedStation.fuels.length === 0 && (
              <p className="station-empty-state">No fuel records available for this station.</p>
            )}
            {!loading && !selectedStation && userStation.length > 0 && (
              <p className="station-empty-state">Select a station to see current fuel stock.</p>
            )}
          </div>
        </div>

        <div className="fuel-card">
          <div className="station-selector-heading">
            <div>
              <span className="station-section-kicker">WORKSPACE</span>
              <h2>Update your fuel stock</h2>
            </div>
            <div className="header-actions">
              <button className="cancel-btn" onClick={discardBtn}>Discard</button>
              <button className="save-btn" onClick={updateFuel}>Save stock update</button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default FuelStock;
