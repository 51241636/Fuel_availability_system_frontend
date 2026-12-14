import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import api from "./Api";

/** Must match STOCK_UPDATED_EVENT in backend/src/service/stockEvents.ts */
export const STOCK_UPDATED_EVENT = "station:stockUpdated";

export interface StockFuel {
  fuelType: string;
  available: boolean;
  tankCapacity: number;
  currentStock: number;
  fuelPrice: number;
}

export interface StockUpdatePayload {
  stationId: string;
  stationName: string;
  available: boolean;
  fuels: StockFuel[];
  reason: "owner_update" | "booking_paid" | "station_edit";
  updatedAt: string;
}

let socket: Socket | null = null;
let refreshingToken = false;

/** One shared Socket.IO connection for the whole app (same host as the REST API). */
export const getSocket = (): Socket => {
  if (socket) return socket;

  const serverUrl = (api.defaults.baseURL || "http://localhost:3000/api").replace(
    /\/api\/?$/,
    "",
  );

  socket = io(serverUrl, {
    // Read the token on every (re)connect so a refreshed token is always used
    auth: (cb) => cb({ token: localStorage.getItem("accessToken") }),
    withCredentials: true,
    transports: ["websocket", "polling"],
    reconnectionDelayMax: 10000,
  });

  socket.on("connect_error", async (err) => {
    // Access token expired → refresh it once, then connect again
    if (err.message === "unauthorized" && !refreshingToken) {
      refreshingToken = true;
      try {
        const res = await api.post("/newAccessToken");
        if (res.data?.token) {
          localStorage.setItem("accessToken", res.data.token);
          socket?.connect();
        }
      } catch {
        // refresh failed – the API interceptor already handles logging the user out
      } finally {
        refreshingToken = false;
      }
    }
  });

  return socket;
};

/** Call on logout so the next login opens a fresh connection with the new token. */
export const disconnectSocket = () => {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
};

/**
 * Live stock updates: `onUpdate` runs every time an owner changes a station's fuel
 * stock (or a paid booking reduces it). `onReconnect` runs after a dropped connection
 * comes back, so the page can reload anything it may have missed.
 */
export const useStationStockUpdates = (
  onUpdate: (update: StockUpdatePayload) => void,
  onReconnect?: () => void,
) => {
  const updateRef = useRef(onUpdate);
  const reconnectRef = useRef(onReconnect);
  updateRef.current = onUpdate;
  reconnectRef.current = onReconnect;

  useEffect(() => {
    const s = getSocket();

    const updateListener = (payload: StockUpdatePayload) =>
      updateRef.current(payload);
    const reconnectListener = () => reconnectRef.current?.();

    s.on(STOCK_UPDATED_EVENT, updateListener);
    s.io.on("reconnect", reconnectListener);

    return () => {
      s.off(STOCK_UPDATED_EVENT, updateListener);
      s.io.off("reconnect", reconnectListener);
    };
  }, []);
};
