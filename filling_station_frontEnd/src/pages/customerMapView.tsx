/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Circle,
  Polyline,
  ScaleControl,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./customerMapView.css";

import {
  FaPhone,
  FaGasPump,
  FaPaperPlane,
  FaCommentDots,
  FaTimes,
  FaClock,
  FaRoute,
  FaSearch,
  FaLocationArrow,
  FaLayerGroup,
  FaExpand,
  FaCompress,
  FaHeart,
  FaRegHeart,
  FaShareAlt,
  FaChevronLeft,
  FaCog,
  FaMapMarkerAlt,
  FaCar,
  FaGlobeAmericas,
} from "react-icons/fa";

import { getAllStations } from "../services/mapViewService";
import { useStationStockUpdates } from "../services/socket";
import { CustomerSideBar } from "./customerSideBar";
import { LANGS, getDict, type Lang } from "./customerMapView.i18n";
import stationPhotoA from "../assets/fuelStation.avif";
import stationPhotoB from "../assets/fuelImage.jpg";

/* ============================== Types ============================== */

export interface Fuel {
  fuelType: string;
  available: boolean;
  tankCapacity: number;
  currentStock: number;
  fuelPrice: number;
}

type FuelKey = "OcTane92" | "OcTane95" | "Diesel" | "SuperDiesel" | "Kerosene";
type LatLng = [number, number];

interface Station {
  id: string;
  name: string;
  address: string;
  position: LatLng;
  contact: string;
  fuels: Record<FuelKey, Fuel>;
  openTime: string;
  closeTime: string;
  images: string[];
  videoUrl?: string;
}

interface ChatMessage {
  id: number;
  from: "bot" | "user";
  text: string;
  stations?: Station[];
  fuelKey?: FuelKey;
}

type SortKey = "nearest" | "stock" | "price";
type StyleKey = "voyager" | "dark" | "light" | "satellite" | "terrain" | "osm";

/* ============================== Constants ============================== */

const FUEL_KEYS: FuelKey[] = [
  "OcTane92",
  "OcTane95",
  "Diesel",
  "SuperDiesel",
  "Kerosene",
];

const FUEL_LABELS: Record<FuelKey, string> = {
  OcTane92: "Petrol 92",
  OcTane95: "Petrol 95",
  Diesel: "Auto Diesel",
  SuperDiesel: "Super Diesel",
  Kerosene: "Kerosene",
};

const FUEL_SHORT: Record<FuelKey, string> = {
  OcTane92: "92",
  OcTane95: "95",
  Diesel: "D",
  SuperDiesel: "SD",
  Kerosene: "K",
};

const FUEL_KEYWORDS: [FuelKey, RegExp][] = [
  ["SuperDiesel", /super\s*diesel/i],
  ["OcTane92", /92/],
  ["OcTane95", /95/],
  ["Kerosene", /kerosene|kerosine/i],
  ["Diesel", /diesel/i],
];

const OSM_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTR = "&copy; OpenStreetMap contributors";

// All styles are key-free (OpenStreetMap, Esri, OpenTopoMap). Dark / light / vivid
// are CSS filters over OpenStreetMap tiles, so nothing needs an API key.
const MAP_STYLES: Record<
  StyleKey,
  { name: string; url: string; attribution: string; maxZoom: number; swatch: string; tileClass: string }
> = {
  voyager: {
    name: "Vivid",
    url: OSM_URL,
    attribution: OSM_ATTR,
    maxZoom: 19,
    tileClass: "cmv-tiles-vivid",
    swatch: "linear-gradient(135deg,#e8eef5,#b9d3ea 55%,#f4d9a8)",
  },
  dark: {
    name: "Midnight",
    url: OSM_URL,
    attribution: OSM_ATTR,
    maxZoom: 19,
    tileClass: "cmv-tiles-dark",
    swatch: "linear-gradient(135deg,#0b0f1a,#1b2540 55%,#2a1630)",
  },
  light: {
    name: "Light",
    url: OSM_URL,
    attribution: OSM_ATTR,
    maxZoom: 19,
    tileClass: "cmv-tiles-light",
    swatch: "linear-gradient(135deg,#ffffff,#e9edf2 60%,#d5dbe3)",
  },
  satellite: {
    name: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri",
    maxZoom: 19,
    tileClass: "",
    swatch: "linear-gradient(135deg,#1d3b2a,#3a5a3c 50%,#6b5a3a)",
  },
  terrain: {
    name: "Terrain",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap &copy; OpenTopoMap",
    maxZoom: 17,
    tileClass: "",
    swatch: "linear-gradient(135deg,#cfe3b8,#a8c98a 50%,#d9c99a)",
  },
  osm: {
    name: "Classic",
    url: OSM_URL,
    attribution: OSM_ATTR,
    maxZoom: 19,
    tileClass: "",
    swatch: "linear-gradient(135deg,#f2efe9,#aad3df 55%,#c8facc)",
  },
};

const CURRENCIES = ["Rs.", "$", "€", "£", "₹", "AED"];
const WORLD_CITIES: { name: string; pos: LatLng; zoom: number }[] = [
  { name: "Colombo", pos: [6.9271, 79.8612], zoom: 12 },
  { name: "Kandy", pos: [7.2906, 80.6337], zoom: 12 },
  { name: "Dubai", pos: [25.2048, 55.2708], zoom: 11 },
  { name: "London", pos: [51.5074, -0.1278], zoom: 11 },
  { name: "New York", pos: [40.7128, -74.006], zoom: 11 },
  { name: "Tokyo", pos: [35.6762, 139.6503], zoom: 11 },
  { name: "Sydney", pos: [-33.8688, 151.2093], zoom: 11 },
];

const QUICK_REPLIES = [
  "Cheapest petrol 92",
  "Diesel nearby",
  "Opening hours",
  "Call this station",
];

/* ============================== Helpers ============================== */

const fuelPercent = (fuel?: Fuel) => {
  if (!fuel || fuel.tankCapacity <= 0) return 0;
  return Math.min(
    100,
    Math.max(0, Math.round((fuel.currentStock / fuel.tankCapacity) * 100)),
  );
};

const levelOf = (pct: number): "out" | "low" | "ok" =>
  pct === 0 ? "out" : pct <= 30 ? "low" : "ok";

const fuelLevelOf = (f: Fuel) =>
  f.available && f.currentStock > 0 ? levelOf(fuelPercent(f)) : "out";

const hasFuel = (s: Station) =>
  FUEL_KEYS.some((k) => s.fuels[k].available && s.fuels[k].currentStock > 0);

const haversineKm = (a: LatLng, b: LatLng) => {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLon = ((b[1] - a[1]) * Math.PI) / 180;
  const la1 = (a[0] * Math.PI) / 180;
  const la2 = (b[0] * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

const formatDistance = (km: number | null, unit: "km" | "mi") => {
  if (km === null) return "";
  const v = unit === "km" ? km : km * 0.621371;
  if (v < 1) return `${Math.round(v * (unit === "km" ? 1000 : 5280))} ${unit === "km" ? "m" : "ft"}`;
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${unit}`;
};

/** Parses "06:00", "6:00 AM", "18:30" → minutes since midnight, or null. */
const toMinutes = (t?: string): number | null => {
  if (!t) return null;
  const m = t.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const min = m[2] ? parseInt(m[2], 10) : 0;
  const ap = m[3]?.toLowerCase();
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  if (h > 24 || min > 59) return null;
  return h * 60 + min;
};

const isOpenNow = (s: Station): boolean | null => {
  const o = toMinutes(s.openTime);
  const c = toMinutes(s.closeTime);
  if (o === null || c === null) return null;
  if (o === c) return true; // 24h
  const now = new Date().getHours() * 60 + new Date().getMinutes();
  return o < c ? now >= o && now < c : now >= o || now < c;
};

const cheapestPrice = (s: Station): number | null => {
  const prices = FUEL_KEYS.map((k) => s.fuels[k])
    .filter((f) => f.available && f.currentStock > 0 && f.fuelPrice > 0)
    .map((f) => f.fuelPrice);
  return prices.length ? Math.min(...prices) : null;
};

const stationScore = (s: Station) =>
  Math.max(...FUEL_KEYS.map((k) => fuelPercent(s.fuels[k])));

const emptyFuel = (fuelType: string): Fuel => ({
  fuelType,
  available: false,
  currentStock: 0,
  tankCapacity: 0,
  fuelPrice: 0,
});

const buildFuels = (list: Fuel[] | undefined): Record<FuelKey, Fuel> => {
  const find = (t: string) =>
    list?.find((f) => f.fuelType === t) ?? emptyFuel(t);
  return {
    OcTane92: find("OcTane92"),
    OcTane95: find("OcTane95"),
    Diesel: find("Diesel"),
    SuperDiesel: find("SuperDiesel"),
    Kerosene: find("Kerosene"),
  };
};

/** Gives every station 2 photos (own images first, bundled ones as fallback). */
const stationImages = (raw: any, index: number): string[] => {
  const own: string[] = [];
  const candidates = [raw.stationImage, raw.image, raw.imageUrl, raw.photo];
  candidates.forEach((c) => typeof c === "string" && c && own.push(c));
  if (Array.isArray(raw.images))
    raw.images.forEach((c: unknown) => typeof c === "string" && own.push(c));
  const fallback =
    index % 2 === 0 ? [stationPhotoA, stationPhotoB] : [stationPhotoB, stationPhotoA];
  return [...own, ...fallback];
};

const brandIcon = (level: "ok" | "low" | "out", label: string, selected: boolean) =>
  L.divIcon({
    className: "cmv-marker-wrap",
    html: `<div class="cmv-pin ${level} ${selected ? "selected" : ""}">
             <span class="cmv-pin-pulse"></span>
             <span class="cmv-pin-body"><svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v7h1.5a2 2 0 0 1 2 2v3.5a1 1 0 0 0 2 0V9.4l-2.3-2.3a1 1 0 1 1 1.4-1.4l3 3a1 1 0 0 1 .3.7v8.6a3 3 0 0 1-6 0V14H14v7h1v1H3v-1h1Zm3-14v4h5V7H7Z"/></svg></span>
             ${label ? `<span class="cmv-pin-price">${label}</span>` : ""}
           </div>`,
    iconSize: [44, 52],
    iconAnchor: [22, 46],
  });

const userIcon = L.divIcon({
  className: "cmv-marker-wrap",
  html: `<div class="cmv-me"><span></span><i></i></div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 17],
});

/* ============================== Map helpers ============================== */

function MapBridge({ onReady }: { onReady: (m: L.Map) => void }) {
  const map = useMap();
  useEffect(() => {
    onReady(map);
    const t = setTimeout(() => map.invalidateSize(), 300);
    return () => clearTimeout(t);
  }, [map, onReady]);
  return null;
}

function CursorCoords({ onMove }: { onMove: (p: LatLng) => void }) {
  useMapEvents({
    mousemove: (e) => onMove([e.latlng.lat, e.latlng.lng]),
  });
  return null;
}

function ResizeWatcher({ trigger }: { trigger: unknown }) {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 350);
    return () => clearTimeout(t);
  }, [trigger, map]);
  return null;
}

/* ============================== Small UI pieces ============================== */

function StationGallery({
  station,
  className = "",
  tall = false,
}: {
  station: Station;
  className?: string;
  tall?: boolean;
}) {
  const [idx, setIdx] = useState(0);
  const count = station.images.length;

  useEffect(() => {
    if (station.videoUrl || count < 2) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % count), 4200);
    return () => clearInterval(t);
  }, [count, station.videoUrl]);

  return (
    <div className={`cmv-gallery ${tall ? "tall" : ""} ${className}`}>
      {station.videoUrl ? (
        <video
          className="cmv-gallery-video"
          src={station.videoUrl}
          autoPlay
          muted
          loop
          playsInline
        />
      ) : (
        station.images.map((src, i) => (
          <img
            key={src + i}
            src={src}
            alt={i === idx ? station.name : ""}
            className={`cmv-gallery-img ${i === idx ? "active" : ""}`}
            loading="lazy"
          />
        ))
      )}
      <div className="cmv-gallery-shade" />
      {!station.videoUrl && count > 1 && (
        <div className="cmv-gallery-dots">
          {station.images.slice(0, 5).map((_, i) => (
            <button
              type="button"
              key={i}
              className={i === idx ? "on" : ""}
              onClick={(e) => {
                e.stopPropagation();
                setIdx(i);
              }}
              aria-label={`Photo ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function FuelTank({
  label,
  fuel,
  currency,
  perLitre,
}: {
  label: string;
  fuel: Fuel;
  currency: string;
  perLitre: string;
}) {
  const pct = fuelPercent(fuel);
  const level = fuelLevelOf(fuel);
  return (
    <div className={`cmv-tank ${level}`}>
      <div className="cmv-tank-glass">
        <div className="cmv-tank-liquid" style={{ height: `${pct}%` }}>
          <span className="cmv-wave" />
          <span className="cmv-wave w2" />
        </div>
        <b>{pct}%</b>
      </div>
      <div className="cmv-tank-name">{label}</div>
      <div className="cmv-tank-price">
        {fuel.fuelPrice > 0 ? (
          <>
            {currency} {fuel.fuelPrice}
            <small>{perLitre}</small>
          </>
        ) : (
          "—"
        )}
      </div>
    </div>
  );
}

/* ============================== Main component ============================== */

function CustomerMapView() {
  const [allStations, setStations] = useState<Station[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileErrors = useRef(0);

  // Filters / sorting
  const [query, setQuery] = useState("");
  const [fuelFilter, setFuelFilter] = useState<FuelKey | "all">("all");
  const [sort, setSort] = useState<SortKey>("nearest");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [radiusKm, setRadiusKm] = useState(0); // 0 = anywhere

  // Map options
  const [styleKey, setStyleKey] = useState<StyleKey>("dark");
  const [stylesOpen, setStylesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showRadius, setShowRadius] = useState(true);
  const [showRoute, setShowRoute] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [panelHidden, setPanelHidden] = useState(false);
  const [cursor, setCursor] = useState<LatLng | null>(null);
  const [toast, setToast] = useState("");

  // International
  const [lang, setLang] = useState<Lang>(
    () => (localStorage.getItem("cmv_lang") as Lang) || "en",
  );
  const [unit, setUnit] = useState<"km" | "mi">(
    () => (localStorage.getItem("cmv_unit") as "km" | "mi") || "km",
  );
  const [currency, setCurrency] = useState(
    () => localStorage.getItem("cmv_currency") || "Rs.",
  );
  const t = getDict(lang);

  // Geocoder
  const [places, setPlaces] = useState<
    { name: string; pos: LatLng; bbox?: [number, number, number, number] }[]
  >([]);
  const [searchFocus, setSearchFocus] = useState(false);

  // Favourites
  const [favs, setFavs] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("cmv_favs") || "[]");
    } catch {
      return [];
    }
  });

  // Chat
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatTyping, setChatTyping] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { id: 1, from: "bot", text: getDict(lang).buddyHello },
  ]);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);
  const chatNextId = useRef(2);

  /* ---------- persistence ---------- */
  useEffect(() => localStorage.setItem("cmv_lang", lang), [lang]);
  useEffect(() => localStorage.setItem("cmv_unit", unit), [unit]);
  useEffect(() => localStorage.setItem("cmv_currency", currency), [currency]);
  useEffect(() => localStorage.setItem("cmv_favs", JSON.stringify(favs)), [favs]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2200);
  }, []);

  /* ---------- chat effects ---------- */
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chatMessages, chatTyping, chatOpen]);

  useEffect(() => {
    if (chatOpen) setTimeout(() => chatInputRef.current?.focus(), 250);
  }, [chatOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setChatOpen(false);
        setStylesOpen(false);
        setSettingsOpen(false);
        setFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ---------- live geolocation ---------- */
  useEffect(() => {
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (p) => setUserLocation([p.coords.latitude, p.coords.longitude]),
      (err) => console.error("Live location error:", err.message),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  /* ---------- load stations ---------- */
  useEffect(() => {
    (async () => {
      try {
        const response = await getAllStations();
        const data: Station[] = response.map((s: any, i: number) => ({
          id: String(s._id),
          name: s.stationName,
          address: s.stationAddress,
          position: [s.location.coordinates[1], s.location.coordinates[0]],
          contact: s.stationContact,
          fuels: buildFuels(s.fuels),
          openTime: s.openTime,
          closeTime: s.closeTime,
          images: stationImages(s, i),
          videoUrl: typeof s.videoUrl === "string" ? s.videoUrl : undefined,
        }));
        setStations(data);
        if (data.length > 0) setSelectedId(data[0].id);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  /* ---------- live stock via socket ---------- */
  useStationStockUpdates((update) => {
    setStations((prev) =>
      prev.map((s) =>
        s.id !== String(update.stationId)
          ? s
          : { ...s, fuels: buildFuels(update.fuels as Fuel[]) },
      ),
    );
    showToast(`${update.stationName}: stock updated`);
  });

  /* ---------- geocoding (worldwide search) ---------- */
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=4&q=${encodeURIComponent(q)}`,
          { signal: ctrl.signal, headers: { "Accept-Language": lang } },
        );
        const json = await res.json();
        setPlaces(
          json.map((r: any) => ({
            name: r.display_name as string,
            pos: [parseFloat(r.lat), parseFloat(r.lon)] as LatLng,
            bbox: r.boundingbox
              ? ([
                  parseFloat(r.boundingbox[0]),
                  parseFloat(r.boundingbox[2]),
                  parseFloat(r.boundingbox[1]),
                  parseFloat(r.boundingbox[3]),
                ] as [number, number, number, number])
              : undefined,
          })),
        );
      } catch {
        /* aborted or offline – ignore */
      }
    }, 450);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, lang]);

  /* ---------- derived data ---------- */
  const shownPlaces = query.trim().length >= 3 ? places : [];
  const origin: LatLng | null = userLocation;

  const withDistance = useMemo(
    () =>
      allStations.map((s) => ({
        s,
        km: origin ? haversineKm(origin, s.position) : null,
      })),
    [allStations, origin],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = withDistance.filter(({ s, km }) => {
      if (q && !(s.name + " " + s.address).toLowerCase().includes(q)) return false;
      if (fuelFilter !== "all") {
        const f = s.fuels[fuelFilter];
        if (!(f.available && f.currentStock > 0)) return false;
      }
      if (onlyOpen && isOpenNow(s) === false) return false;
      if (onlyFavs && !favs.includes(s.id)) return false;
      if (radiusKm > 0 && km !== null && km > radiusKm) return false;
      return true;
    });
    list = [...list].sort((a, b) => {
      if (sort === "nearest") {
        if (a.km === null || b.km === null) return a.s.name.localeCompare(b.s.name);
        return a.km - b.km;
      }
      if (sort === "stock") return stationScore(b.s) - stationScore(a.s);
      return (cheapestPrice(a.s) ?? Infinity) - (cheapestPrice(b.s) ?? Infinity);
    });
    return list;
  }, [withDistance, query, fuelFilter, onlyOpen, onlyFavs, favs, radiusKm, sort]);

  const selected = useMemo(
    () => allStations.find((s) => s.id === selectedId) ?? null,
    [allStations, selectedId],
  );
  const selectedKm = useMemo(
    () => (selected && origin ? haversineKm(origin, selected.position) : null),
    [selected, origin],
  );

  const stats = useMemo(
    () => ({
      total: allStations.length,
      open: allStations.filter((s) => isOpenNow(s) !== false).length,
      withFuel: allStations.filter(hasFuel).length,
    }),
    [allStations],
  );

  /* ---------- actions ---------- */
  const handleMapReady = useCallback((m: L.Map) => {
    mapRef.current = m;
  }, []);

  const flyTo = useCallback((pos: LatLng, zoom = 15) => {
    mapRef.current?.flyTo(pos, zoom, { duration: 1.4 });
  }, []);

  const selectStation = useCallback(
    (s: Station, openDetail = true) => {
      setSelectedId(s.id);
      if (openDetail) setDetailOpen(true);
      setPanelHidden(false);
      flyTo(s.position, Math.max(mapRef.current?.getZoom() ?? 0, 14));
    },
    [flyTo],
  );

  const locateMe = () => {
    if (userLocation) {
      flyTo(userLocation, 15);
      return;
    }
    if (!navigator.geolocation) return showToast("Geolocation not supported");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const loc: LatLng = [p.coords.latitude, p.coords.longitude];
        setUserLocation(loc);
        flyTo(loc, 15);
      },
      () => showToast("Location permission denied"),
    );
  };

  const fitAll = () => {
    const pts = visible.map(({ s }) => s.position);
    if (pts.length > 1) mapRef.current?.flyToBounds(L.latLngBounds(pts), { padding: [80, 80], duration: 1.2 });
    else if (pts.length === 1) flyTo(pts[0]);
  };

  const toggleFav = (id: string) =>
    setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));

  const shareStation = async (s: Station) => {
    const url = `https://www.google.com/maps/search/?api=1&query=${s.position[0]},${s.position[1]}`;
    const text = `${s.name} – ${s.address}`;
    try {
      if (navigator.share) await navigator.share({ title: s.name, text, url });
      else {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        showToast(t.copied);
      }
    } catch {
      /* cancelled */
    }
  };

  const googleUrl = (s: Station) =>
    `https://www.google.com/maps/dir/?api=1&destination=${s.position[0]},${s.position[1]}&travelmode=driving`;
  const wazeUrl = (s: Station) =>
    `https://waze.com/ul?ll=${s.position[0]},${s.position[1]}&navigate=yes`;
  const appleUrl = (s: Station) =>
    `https://maps.apple.com/?daddr=${s.position[0]},${s.position[1]}&dirflg=d`;

  const resetFilters = () => {
    setQuery("");
    setFuelFilter("all");
    setSort("nearest");
    setOnlyOpen(false);
    setOnlyFavs(false);
    setRadiusKm(0);
  };

  /* ---------- chatbot ---------- */
  const buildChatReply = (raw: string): Omit<ChatMessage, "id" | "from"> => {
    const q = raw.toLowerCase();
    const match = FUEL_KEYWORDS.find(([, re]) => re.test(raw));
    const wantsCheap = /cheap|lowest|low price|best price/.test(q);

    if (match) {
      const [key] = match;
      const label = FUEL_LABELS[key];
      const found = withDistance
        .filter(({ s }) => s.fuels[key].available && s.fuels[key].currentStock > 0)
        .sort((a, b) =>
          wantsCheap
            ? (a.s.fuels[key].fuelPrice || Infinity) - (b.s.fuels[key].fuelPrice || Infinity)
            : a.km !== null && b.km !== null
              ? a.km - b.km
              : fuelPercent(b.s.fuels[key]) - fuelPercent(a.s.fuels[key]),
        )
        .slice(0, 5)
        .map((x) => x.s);

      if (!found.length)
        return { text: `No station currently has ${label} in stock. Check back soon.` };
      return {
        text: `${found.length} station${found.length > 1 ? "s have" : " has"} ${label} right now${wantsCheap ? ", cheapest first" : origin ? ", nearest first" : ", fullest tanks first"}:`,
        stations: found,
        fuelKey: key,
      };
    }

    if (/nearest|closest|near me|nearby/.test(q)) {
      const n = withDistance.filter((x) => x.km !== null).sort((a, b) => a.km! - b.km!)[0];
      if (n) {
        selectStation(n.s);
        return { text: `The nearest station is ${n.s.name}, ${formatDistance(n.km, unit)} away.` };
      }
      return { text: "Turn on location so I can find the nearest station." };
    }

    if (!selected) return { text: "Select a station first." };

    if (/open|close|hour|time/.test(q))
      return { text: `${selected.name} is open from ${selected.openTime} to ${selected.closeTime}.` };
    if (/call|phone|contact|number/.test(q))
      return { text: `You can reach ${selected.name} on ${selected.contact}.` };
    if (/direction|route|navigate|how.*get|way/.test(q)) {
      window.open(googleUrl(selected), "_blank", "noopener,noreferrer");
      return { text: `Opening directions to ${selected.name} in Google Maps.` };
    }
    if (/price|cost|rate|how much/.test(q)) {
      const lines = FUEL_KEYS.filter((k) => selected.fuels[k].fuelPrice > 0).map(
        (k) => `${FUEL_LABELS[k]}: ${currency} ${selected.fuels[k].fuelPrice}`,
      );
      return {
        text: lines.length
          ? `Prices at ${selected.name}:\n${lines.join("\n")}`
          : `${selected.name} hasn't published prices yet.`,
      };
    }
    if (/^(hi|hello|hey|good)/.test(q)) return { text: "Hello! Which fuel are you looking for?" };
    if (/thank/.test(q)) return { text: "You're welcome. Safe travels!" };
    return {
      text: "I can help with fuel availability, prices, opening hours, phone numbers and directions. Try one of the suggestions below.",
    };
  };

  const sendChat = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || chatTyping) return;
    setChatMessages((m) => [...m, { id: chatNextId.current++, from: "user", text: trimmed }]);
    setChatInput("");
    setChatTyping(true);
    setTimeout(() => {
      const reply = buildChatReply(trimmed);
      setChatMessages((m) => [...m, { id: chatNextId.current++, from: "bot", ...reply }]);
      setChatTyping(false);
    }, 700);
  };

  /* ============================== Render states ============================== */

  if (loading) {
    return (
      <div className="cmv-loading">
        <div className="cmv-loading-orb">
          <FaGasPump />
          <span className="cmv-ring r1" />
          <span className="cmv-ring r2" />
          <span className="cmv-ring r3" />
        </div>
        <h2>Finding fuel stations</h2>
        <p>Syncing live stock from around the world…</p>
        <div className="cmv-loading-bar"><span /></div>
      </div>
    );
  }

  const style = MAP_STYLES[styleKey];
  const darkUi = styleKey === "dark" || styleKey === "satellite";

  /* ============================== JSX ============================== */

  return (
    <div className="pump-dashboard cmv-shell">
      <CustomerSideBar />

      <main className={`cmv-main ${fullscreen ? "is-fullscreen" : ""} ${darkUi ? "ui-dark" : "ui-light"}`}>
        {/* ---------------- MAP ---------------- */}
        <MapContainer
          center={[7.8731, 80.7718]}
          zoom={8}
          minZoom={2}
          maxZoom={style.maxZoom}
          zoomControl={false}
          worldCopyJump
          className="cmv-map"
          scrollWheelZoom
        >
          <TileLayer
            key={styleKey}
            attribution={style.attribution}
            url={style.url}
            maxZoom={style.maxZoom}
            className={style.tileClass}
            eventHandlers={{
              tileerror: () => {
                tileErrors.current += 1;
                // Provider blocked / needs a key → fall back to OpenStreetMap
                if (tileErrors.current >= 6 && styleKey !== "osm") {
                  tileErrors.current = 0;
                  setStyleKey("osm");
                  showToast("Map style unavailable – switched to Classic");
                }
              },
              tileload: () => {
                tileErrors.current = 0;
              },
            }}
          />
          <ScaleControl position="bottomleft" imperial={unit === "mi"} />
          <MapBridge onReady={handleMapReady} />
          <CursorCoords onMove={setCursor} />
          <ResizeWatcher trigger={`${panelHidden}-${fullscreen}-${detailOpen}`} />

          {userLocation && (
            <>
              <Marker position={userLocation} icon={userIcon} zIndexOffset={1000} />
              {showRadius && radiusKm > 0 && (
                <Circle
                  center={userLocation}
                  radius={radiusKm * 1000}
                  pathOptions={{
                    color: "#ff3b3b",
                    weight: 1.5,
                    dashArray: "6 8",
                    fillColor: "#ff3b3b",
                    fillOpacity: 0.06,
                    className: "cmv-radius",
                  }}
                />
              )}
              {showRoute && selected && (
                <Polyline
                  positions={[userLocation, selected.position]}
                  pathOptions={{
                    color: "#38bdf8",
                    weight: 3,
                    opacity: 0.9,
                    dashArray: "2 10",
                    lineCap: "round",
                    className: "cmv-route",
                  }}
                />
              )}
            </>
          )}

          {visible.map(({ s }) => {
            const best = cheapestPrice(s);
            const level = !hasFuel(s)
              ? "out"
              : FUEL_KEYS.some(
                    (k) => fuelLevelOf(s.fuels[k]) === "ok",
                  )
                ? "ok"
                : "low";
            return (
              <Marker
                key={s.id}
                position={s.position}
                icon={brandIcon(level, best ? `${best}` : "", s.id === selectedId)}
                zIndexOffset={s.id === selectedId ? 900 : 0}
                eventHandlers={{ click: () => selectStation(s) }}
              />
            );
          })}
        </MapContainer>

        {/* ---------------- TOP BAR ---------------- */}
        <div className="cmv-top">
          <div className="cmv-brandcard">
            <div className="cmv-brandicon"><FaGlobeAmericas /></div>
            <div>
              <h1>{t.title}</h1>
              <p>{t.subtitle}</p>
            </div>
          </div>

          <div className={`cmv-search ${searchFocus ? "focus" : ""}`}>
            <FaSearch className="cmv-search-ic" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setSearchFocus(true)}
              onBlur={() => setTimeout(() => setSearchFocus(false), 180)}
              placeholder={t.searchPlaceholder}
              aria-label="Search"
            />
            {query && (
              <button type="button" className="cmv-search-x" onClick={() => setQuery("")} aria-label="Clear">
                <FaTimes />
              </button>
            )}

            {searchFocus && (
              <div className="cmv-suggest">
                {query.trim().length < 3 && (
                  <>
                    <div className="cmv-suggest-title">{t.places}</div>
                    <div className="cmv-city-grid">
                      {WORLD_CITIES.map((c) => (
                        <button
                          type="button"
                          key={c.name}
                          onMouseDown={() => flyTo(c.pos, c.zoom)}
                        >
                          <FaMapMarkerAlt /> {c.name}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {query.trim().length >= 3 && visible.length > 0 && (
                  <>
                    <div className="cmv-suggest-title">{t.stations}</div>
                    {visible.slice(0, 3).map(({ s }) => (
                      <button type="button" key={s.id} onMouseDown={() => selectStation(s)}>
                        <FaGasPump /> <span>{s.name}<small>{s.address}</small></span>
                      </button>
                    ))}
                  </>
                )}
                {shownPlaces.length > 0 && (
                  <>
                    <div className="cmv-suggest-title">{t.places}</div>
                    {shownPlaces.map((p) => (
                      <button
                        type="button"
                        key={p.name}
                        onMouseDown={() => {
                          if (p.bbox)
                            mapRef.current?.flyToBounds(
                              [[p.bbox[0], p.bbox[1]], [p.bbox[2], p.bbox[3]]],
                              { duration: 1.4, maxZoom: 14 },
                            );
                          else flyTo(p.pos, 12);
                          setQuery("");
                        }}
                      >
                        <FaMapMarkerAlt /> <span>{p.name}</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ---------------- MAP TOOLS (left) ---------------- */}
        <div className="cmv-tools">
          <button type="button" onClick={locateMe} title={t.locateMe} aria-label={t.locateMe}>
            <FaLocationArrow />
          </button>
          <button
            type="button"
            className={stylesOpen ? "on" : ""}
            onClick={() => { setStylesOpen((o) => !o); setSettingsOpen(false); }}
            title={t.layers}
            aria-label={t.layers}
          >
            <FaLayerGroup />
          </button>
          <button type="button" onClick={fitAll} title="Fit all stations" aria-label="Fit all stations">
            <FaGlobeAmericas />
          </button>
          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            title={t.fullscreen}
            aria-label={t.fullscreen}
          >
            {fullscreen ? <FaCompress /> : <FaExpand />}
          </button>
          <button
            type="button"
            className={settingsOpen ? "on" : ""}
            onClick={() => { setSettingsOpen((o) => !o); setStylesOpen(false); }}
            title={t.settings}
            aria-label={t.settings}
          >
            <FaCog />
          </button>
          <div className="cmv-zoom">
            <button type="button" onClick={() => mapRef.current?.zoomIn()} aria-label="Zoom in">+</button>
            <button type="button" onClick={() => mapRef.current?.zoomOut()} aria-label="Zoom out">−</button>
          </div>
        </div>

        {/* Map style picker */}
        {stylesOpen && (
          <div className="cmv-popover cmv-styles">
            <h4>{t.layers}</h4>
            <div className="cmv-style-grid">
              {(Object.keys(MAP_STYLES) as StyleKey[]).map((k) => (
                <button
                  type="button"
                  key={k}
                  className={k === styleKey ? "on" : ""}
                  onClick={() => setStyleKey(k)}
                >
                  <span style={{ background: MAP_STYLES[k].swatch }} />
                  {MAP_STYLES[k].name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Settings */}
        {settingsOpen && (
          <div className="cmv-popover cmv-settings">
            <h4>{t.settings}</h4>

            <label>{t.language}</label>
            <div className="cmv-seg wrap">
              {LANGS.map((l) => (
                <button
                  type="button"
                  key={l.code}
                  className={lang === l.code ? "on" : ""}
                  onClick={() => {
                    setLang(l.code);
                    setChatMessages((m) => m.map((x, i) => (i === 0 ? { ...x, text: getDict(l.code).buddyHello } : x)));
                  }}
                >
                  {l.label}
                </button>
              ))}
            </div>

            <label>{t.units}</label>
            <div className="cmv-seg">
              {(["km", "mi"] as const).map((u) => (
                <button type="button" key={u} className={unit === u ? "on" : ""} onClick={() => setUnit(u)}>
                  {u}
                </button>
              ))}
            </div>

            <label>{t.currency}</label>
            <div className="cmv-seg wrap">
              {CURRENCIES.map((c) => (
                <button type="button" key={c} className={currency === c ? "on" : ""} onClick={() => setCurrency(c)}>
                  {c}
                </button>
              ))}
            </div>

            <div className="cmv-switch-row">
              <span>{t.showRadius}</span>
              <button type="button" className={`cmv-switch ${showRadius ? "on" : ""}`} onClick={() => setShowRadius((v) => !v)} aria-pressed={showRadius}><i /></button>
            </div>
            <div className="cmv-switch-row">
              <span>{t.showRoute}</span>
              <button type="button" className={`cmv-switch ${showRoute ? "on" : ""}`} onClick={() => setShowRoute((v) => !v)} aria-pressed={showRoute}><i /></button>
            </div>
          </div>
        )}

        {/* ---------------- STATS + LEGEND (bottom-left) ---------------- */}
        <div className="cmv-bottom">
          <div className="cmv-stats">
            <div><b>{stats.total}</b><span>{t.stations}</span></div>
            <div><b>{stats.open}</b><span>{t.openNow}</span></div>
            <div><b>{stats.withFuel}</b><span>{t.inStock}</span></div>
          </div>
          <div className="cmv-legend">
            <span><i className="ok" />{t.available}</span>
            <span><i className="low" />{t.low}</span>
            <span><i className="out" />{t.out}</span>
          </div>
          {cursor && (
            <div className="cmv-coords">
              {cursor[0].toFixed(4)}, {cursor[1].toFixed(4)}
            </div>
          )}
        </div>

        {/* ---------------- RIGHT PANEL ---------------- */}
        <button
          type="button"
          className={`cmv-panel-toggle ${panelHidden ? "hidden" : ""}`}
          onClick={() => setPanelHidden((h) => !h)}
          aria-label="Toggle panel"
        >
          <FaChevronLeft />
        </button>

        <aside className={`cmv-panel ${panelHidden ? "is-hidden" : ""}`}>
          {/* ===== LIST VIEW ===== */}
          <div className={`cmv-view list ${detailOpen && selected ? "away" : ""}`}>
            <div className="cmv-aurora">
              <span className="drop d1" /><span className="drop d2" /><span className="drop d3" />
              <div className="cmv-aurora-text">
                <small>{t.nearbyStations}</small>
                <strong>{visible.length} / {allStations.length}</strong>
              </div>
              <FaGasPump className="cmv-aurora-pump" />
            </div>

            <div className="cmv-chips" role="tablist" aria-label="Fuel type">
              <button type="button" className={fuelFilter === "all" ? "on" : ""} onClick={() => setFuelFilter("all")}>
                {t.allFuels}
              </button>
              {FUEL_KEYS.map((k) => (
                <button type="button" key={k} className={fuelFilter === k ? "on" : ""} onClick={() => setFuelFilter(k)}>
                  {FUEL_LABELS[k]}
                </button>
              ))}
            </div>

            <div className="cmv-filter-row">
              <div className="cmv-seg small">
                {([
                  ["nearest", t.nearest],
                  ["stock", t.mostStock],
                  ["price", t.cheapest],
                ] as [SortKey, string][]).map(([k, label]) => (
                  <button type="button" key={k} className={sort === k ? "on" : ""} onClick={() => setSort(k)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="cmv-filter-row toggles">
              <button type="button" className={`cmv-tog ${onlyOpen ? "on" : ""}`} onClick={() => setOnlyOpen((v) => !v)}>
                <FaClock /> {t.openNow}
              </button>
              <button type="button" className={`cmv-tog ${onlyFavs ? "on" : ""}`} onClick={() => setOnlyFavs((v) => !v)}>
                <FaHeart /> {t.favorites}
              </button>
              <button type="button" className="cmv-tog ghost" onClick={resetFilters}>{t.reset}</button>
            </div>

            <div className="cmv-radius-row">
              <span>{t.radius}: <b>{radiusKm === 0 ? t.anywhere : formatDistance(radiusKm, unit)}</b></span>
              <input
                type="range"
                min={0}
                max={50}
                step={1}
                value={radiusKm}
                disabled={!origin}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                aria-label={t.radius}
              />
            </div>

            <div className="cmv-list">
              {visible.map(({ s, km }, i) => {
                const open = isOpenNow(s);
                const best = cheapestPrice(s);
                return (
                  <article
                    key={s.id}
                    className={`cmv-card ${s.id === selectedId ? "selected" : ""}`}
                    style={{ animationDelay: `${Math.min(i, 8) * 55}ms` }}
                    onClick={() => selectStation(s)}
                    tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && selectStation(s)}
                  >
                    <StationGallery station={s} className="cmv-card-media" />
                    <span className={`cmv-badge ${open === null ? "na" : open ? "open" : "closed"}`}>
                      <i />{open === null ? t.hoursUnknown : open ? t.open : t.closed}
                    </span>
                    <button
                      type="button"
                      className={`cmv-heart ${favs.includes(s.id) ? "on" : ""}`}
                      onClick={(e) => { e.stopPropagation(); toggleFav(s.id); }}
                      aria-label={favs.includes(s.id) ? t.saved : t.save}
                    >
                      {favs.includes(s.id) ? <FaHeart /> : <FaRegHeart />}
                    </button>

                    <div className="cmv-card-body">
                      <div className="cmv-card-title">
                        <h4>{s.name}</h4>
                        {km !== null && <span className="cmv-dist"><FaRoute /> {formatDistance(km, unit)}</span>}
                      </div>
                      <p className="cmv-addr"><FaMapMarkerAlt /> {s.address}</p>
                      <div className="cmv-fuel-row">
                        {FUEL_KEYS.map((k) => {
                          const lv = fuelLevelOf(s.fuels[k]);
                          return (
                            <span key={k} className={`cmv-dot ${lv}`} title={`${FUEL_LABELS[k]} – ${lv}`}>
                              {FUEL_SHORT[k]}
                            </span>
                          );
                        })}
                        {best !== null && (
                          <span className="cmv-from">{currency} {best}<small>{t.perLitre}</small></span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}

              {visible.length === 0 && (
                <div className="cmv-empty">
                  <FaGasPump />
                  <h4>{t.noStations}</h4>
                  <p>{t.noStationsHint}</p>
                  <button type="button" onClick={resetFilters}>{t.reset}</button>
                </div>
              )}
            </div>
          </div>

          {/* ===== DETAIL VIEW ===== */}
          {selected && (
            <div className={`cmv-view detail ${detailOpen ? "in" : ""}`}>
              <StationGallery station={selected} tall />
              <button type="button" className="cmv-back" onClick={() => setDetailOpen(false)}>
                <FaChevronLeft /> {t.back}
              </button>

              <div className="cmv-detail-scroll">
                <div className="cmv-detail-head">
                  <div>
                    <h3>{selected.name}</h3>
                    <p><FaMapMarkerAlt /> {selected.address}</p>
                  </div>
                  {(() => {
                    const o = isOpenNow(selected);
                    return (
                      <span className={`cmv-badge inline ${o === null ? "na" : o ? "open" : "closed"}`}>
                        <i />{o === null ? t.hoursUnknown : o ? t.open : t.closed}
                      </span>
                    );
                  })()}
                </div>

                <div className="cmv-meta">
                  <div>
                    <FaClock />
                    <span>{t.hours}</span>
                    <b>{selected.openTime} – {selected.closeTime}</b>
                  </div>
                  <div>
                    <FaRoute />
                    <span>{t.away}</span>
                    <b>{selectedKm !== null ? formatDistance(selectedKm, unit) : "—"}</b>
                  </div>
                  <div>
                    <FaCar />
                    <span>{t.eta}</span>
                    <b>{selectedKm !== null ? `${Math.max(1, Math.round((selectedKm / 40) * 60))} min` : "—"}</b>
                  </div>
                </div>

                <div className="cmv-actions">
                  <a className="primary" href={googleUrl(selected)} target="_blank" rel="noopener noreferrer">
                    <FaRoute /> {t.directions}
                  </a>
                  <a href={`tel:${selected.contact}`}><FaPhone /> {t.call}</a>
                  <button type="button" onClick={() => shareStation(selected)}><FaShareAlt /> {t.share}</button>
                  <button
                    type="button"
                    className={favs.includes(selected.id) ? "fav on" : "fav"}
                    onClick={() => toggleFav(selected.id)}
                  >
                    {favs.includes(selected.id) ? <FaHeart /> : <FaRegHeart />}
                    {favs.includes(selected.id) ? t.saved : t.save}
                  </button>
                </div>

                <div className="cmv-nav-apps">
                  <a href={wazeUrl(selected)} target="_blank" rel="noopener noreferrer">Waze</a>
                  <a href={appleUrl(selected)} target="_blank" rel="noopener noreferrer">Apple Maps</a>
                  <a href={googleUrl(selected)} target="_blank" rel="noopener noreferrer">Google Maps</a>
                </div>

                <div className="cmv-section-title">
                  <h4>{t.fuelLevels}</h4>
                  <span className="cmv-live"><i /> {t.liveStock}</span>
                </div>

                <div className="cmv-tanks">
                  {FUEL_KEYS.map((k) => (
                    <FuelTank
                      key={k}
                      label={FUEL_LABELS[k]}
                      fuel={selected.fuels[k]}
                      currency={currency}
                      perLitre={t.perLitre}
                    />
                  ))}
                </div>

                <p className="cmv-tip">{t.tilt}</p>
              </div>
            </div>
          )}
        </aside>

        {toast && <div className="cmv-toast" role="status">{toast}</div>}

        {/* ---------------- CHATBOT ---------------- */}
        <button
          type="button"
          className={`cmv-fab ${chatOpen ? "is-open" : ""}`}
          onClick={() => setChatOpen((o) => !o)}
          aria-label={chatOpen ? "Close chat" : "Open chat"}
          aria-expanded={chatOpen}
        >
          <span className="cmv-fab-ic a"><FaCommentDots /></span>
          <span className="cmv-fab-ic b"><FaTimes /></span>
          {!chatOpen && <span className="cmv-fab-ping" aria-hidden="true" />}
          {!chatOpen && <em>{t.askBuddy}</em>}
        </button>

        <section className={`cmv-chat ${chatOpen ? "is-open" : ""}`} role="dialog" aria-label="FuelBuddy chat" aria-hidden={!chatOpen}>
          <header>
            <div className="cmv-chat-avatar"><FaGasPump /></div>
            <div>
              <h3>FuelBuddy</h3>
              <p><span /> Live station data</p>
            </div>
            <button type="button" onClick={() => setChatOpen(false)} aria-label="Close chat"><FaTimes /></button>
          </header>

          <div className="cmv-chat-body">
            {chatMessages.map((m) => (
              <div key={m.id} className={`cmv-msg ${m.from}`}>
                <div className="cmv-bubble">{m.text}</div>
                {m.stations && m.fuelKey && (
                  <div className="cmv-chat-results">
                    {m.stations.map((s) => {
                      const pct = fuelPercent(s.fuels[m.fuelKey!]);
                      const lv = levelOf(pct);
                      return (
                        <button type="button" key={s.id} onClick={() => selectStation(s)}>
                          <div>
                            <strong>{s.name}</strong>
                            <span className={`pill ${lv}`}>
                              {s.fuels[m.fuelKey!].fuelPrice > 0 ? `${currency} ${s.fuels[m.fuelKey!].fuelPrice}` : lv === "low" ? t.low : t.available}
                            </span>
                          </div>
                          <small>{s.address}</small>
                          <div className="meter"><i className={lv} style={{ width: `${pct}%` }} /></div>
                          <div className="meta"><span><FaClock /> {s.openTime} – {s.closeTime}</span><span>{pct}%</span></div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
            {chatTyping && (
              <div className="cmv-msg bot">
                <div className="cmv-bubble typing"><span /><span /><span /></div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="cmv-chat-chips">
            {QUICK_REPLIES.map((q) => (
              <button type="button" key={q} onClick={() => sendChat(q)} disabled={chatTyping}>{q}</button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendChat(chatInput);
            }}
          >
            <input
              ref={chatInputRef}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={t.buddyPlaceholder}
              aria-label="Type your message"
            />
            <button type="submit" disabled={!chatInput.trim() || chatTyping} aria-label="Send"><FaPaperPlane /></button>
          </form>
        </section>
      </main>
    </div>
  );
}

export default CustomerMapView;
