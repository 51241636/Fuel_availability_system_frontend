import "../pages/login.css";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, MouseEvent as ReactMouseEvent } from "react";
import { loginUser } from "../services/AuthService";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthConext";
import ForgotPassword from "../pages/forgotPassword";
import {
  FiArrowRight,
  FiCheckCircle,
  FiClipboard,
  FiCreditCard,
  FiEye,
  FiEyeOff,
  FiLock,
  FiMap,
  FiMessageCircle,
  FiPieChart,
  FiRefreshCw,
  FiSmartphone,
  FiUser,
  FiZap,
} from "react-icons/fi";

import nightStation from "../assets/fuelImage.jpg";
import forecourt from "../assets/fuelStation.avif";

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

const REMEMBER_KEY = "pumpcheck:rememberedUsername";

type StockState = "ok" | "low" | "out";

const DEMO_FUELS = [
  { name: "Petrol 92", start: 78 },
  { name: "Petrol 95", start: 34 },
  { name: "Auto Diesel", start: 91 },
  { name: "Super Diesel", start: 0 },
  { name: "Kerosene", start: 62 },
];

// Levels the demo card cycles through, to mimic an owner updating stock
const DEMO_STEPS: { fuel: number; level: number }[] = [
  { fuel: 3, level: 58 },
  { fuel: 1, level: 12 },
  { fuel: 0, level: 66 },
  { fuel: 1, level: 88 },
  { fuel: 4, level: 0 },
  { fuel: 3, level: 0 },
  { fuel: 4, level: 74 },
  { fuel: 0, level: 78 },
];

const stateOf = (level: number): StockState =>
  level <= 0 ? "out" : level <= 35 ? "low" : "ok";

const STATE_LABEL: Record<StockState, string> = {
  ok: "Available",
  low: "Running low",
  out: "Out of stock",
};

const TOUR = [
  {
    id: "map",
    icon: FiMap,
    tab: "Find fuel on the map",
    text: "See every registered station, which fuels it has right now, and how full each tank is. Open directions in one tap.",
    image: "/screenshots/customerMapView.png",
    alt: "PumpCheck driver map showing stations across Sri Lanka and their fuel levels",
  },
  {
    id: "ai",
    icon: FiMessageCircle,
    tab: "Ask FuelBuddy",
    text: "Type a question like \u201cIs diesel available nearby?\u201d and get an answer from live station data.",
    image: "/screenshots/customerFuelBuddyAi.png",
    alt: "FuelBuddy assistant answering a question about fuel availability",
  },
  {
    id: "owner",
    icon: FiPieChart,
    tab: "Run your station",
    text: "Owners update stock, see sales and restock costs record themselves, and check profit and loss.",
    image: "/screenshots/ownerDashboard.png",
    alt: "PumpCheck owner dashboard showing station and stock management",
  },
] as const;

const TOUR_INTERVAL = 6500;

const DRIVER_POINTS = [
  {
    icon: FiRefreshCw,
    title: "Stock that updates itself",
    text: "When an owner changes stock, your screen changes too. No refreshing.",
  },
  {
    icon: FiCreditCard,
    title: "Book and pay online",
    text: "Choose a fuel and an amount, pay securely with PayHere, and the litres are set aside for you.",
  },
  {
    icon: FiSmartphone,
    title: "A QR code for the pump",
    text: "Show your booking QR at the station. The owner scans it and you fill up.",
  },
];

const OWNER_POINTS = [
  {
    icon: FiZap,
    title: "Update stock in seconds",
    text: "Change tank levels and prices. Every driver nearby sees the new numbers straight away.",
  },
  {
    icon: FiClipboard,
    title: "Sales and costs record themselves",
    text: "Stock going down logs a sale. Stock going up logs a restock expense.",
  },
  {
    icon: FiPieChart,
    title: "Profit and loss, always current",
    text: "Track revenue, expenses and profit for each station without a spreadsheet.",
  },
];

const STEPS = [
  {
    title: "Find a station",
    text: "Open the map and pick a station with the fuel you need.",
  },
  {
    title: "Book and pay",
    text: "Choose the amount and pay online. Your litres are reserved.",
  },
  {
    title: "Scan and fill up",
    text: "Show your QR code at the pump. The owner scans it and you drive off.",
  },
];

/* ------------------------------------------------------------------ */
/* Small hooks                                                         */
/* ------------------------------------------------------------------ */

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Adds `is-in` to the element the first time it scrolls into view. */
function useRevealOnce<T extends HTMLElement>(ready = true) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!ready || !el) return;

    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      el.classList.add("is-in");
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.2 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [ready]);

  return ref;
}

/* ------------------------------------------------------------------ */
/* Live stock demo card                                                */
/* ------------------------------------------------------------------ */

function LiveStockDemo() {
  const [levels, setLevels] = useState(DEMO_FUELS.map((f) => f.start));
  const [flash, setFlash] = useState<number | null>(null);
  const [caption, setCaption] = useState("Owners update stock, drivers see it instantly");

  useEffect(() => {
    if (prefersReducedMotion()) return;

    let step = 0;
    let clearFlash: ReturnType<typeof setTimeout> | undefined;

    const timer = setInterval(() => {
      const next = DEMO_STEPS[step % DEMO_STEPS.length];
      step += 1;

      setLevels((prev) => prev.map((v, i) => (i === next.fuel ? next.level : v)));
      setFlash(next.fuel);
      setCaption(`${DEMO_FUELS[next.fuel].name} just changed to ${next.level}%`);

      clearTimeout(clearFlash);
      clearFlash = setTimeout(() => setFlash(null), 1400);
    }, 3600);

    return () => {
      clearInterval(timer);
      clearTimeout(clearFlash);
    };
  }, []);

  return (
    <article className="pc-demo" aria-label="Example of live station stock">
      <header className="pc-demo-head">
        <div>
          <h2 className="pc-demo-title">Galle Road Filling Station</h2>
          <p className="pc-demo-sub">Colombo 03, open until 22:00</p>
        </div>
        <span className="pc-live">
          <span className="pc-live-dot" aria-hidden="true" />
          Live
        </span>
      </header>

      <ul className="pc-demo-list">
        {DEMO_FUELS.map((fuel, i) => {
          const state = stateOf(levels[i]);
          return (
            <li
              key={fuel.name}
              className={`pc-demo-row ${flash === i ? "is-flash" : ""}`}
            >
              <span className="pc-demo-name">{fuel.name}</span>
              <span className="pc-demo-bar" aria-hidden="true">
                <span
                  className={`pc-demo-fill pc-demo-fill--${state}`}
                  style={{ width: `${levels[i]}%` }}
                />
              </span>
              <span className={`pc-demo-state pc-demo-state--${state}`}>
                {STATE_LABEL[state]}
              </span>
            </li>
          );
        })}
      </ul>

      <p className="pc-demo-caption">{caption}</p>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Product tour (auto-advancing tabs)                                  */
/* ------------------------------------------------------------------ */

function ProductTour() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const revealRef = useRevealOnce<HTMLDivElement>();

  useEffect(() => {
    if (paused || prefersReducedMotion()) return;
    const timer = setTimeout(
      () => setActive((a) => (a + 1) % TOUR.length),
      TOUR_INTERVAL,
    );
    return () => clearTimeout(timer);
  }, [active, paused]);

  const handleMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion()) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: py * -5, y: px * 7 });
  };

  return (
    <div
      ref={revealRef}
      className="pc-tour pc-reveal"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => {
        setPaused(false);
        setTilt({ x: 0, y: 0 });
      }}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="pc-tour-tabs" role="tablist" aria-label="Product tour">
        {TOUR.map((item, i) => {
          const Icon = item.icon;
          const isActive = i === active;
          return (
            <button
              key={item.id}
              id={`tour-tab-${item.id}`}
              role="tab"
              type="button"
              aria-selected={isActive}
              aria-controls={`tour-panel-${item.id}`}
              className={`pc-tab ${isActive ? "is-active" : ""}`}
              onClick={() => setActive(i)}
            >
              <span className="pc-tab-icon">
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className="pc-tab-body">
                <span className="pc-tab-title">{item.tab}</span>
                <span className="pc-tab-text">{item.text}</span>
              </span>
              <span className="pc-tab-progress" aria-hidden="true">
                {isActive && (
                  <span
                    key={`${active}-${paused}`}
                    className="pc-tab-progress-fill"
                    style={{
                      animationDuration: `${TOUR_INTERVAL}ms`,
                      animationPlayState: paused ? "paused" : "running",
                    }}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="pc-tour-stage" onMouseMove={handleMove}>
        <div
          className="pc-browser"
          style={{
            transform: `perspective(1400px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          }}
        >
          <div className="pc-browser-bar" aria-hidden="true">
            <span />
            <span />
            <span />
            <div className="pc-browser-url">pumpcheck.lk</div>
          </div>
          <div className="pc-browser-screen">
            {TOUR.map((item, i) => (
              <img
                key={item.id}
                id={`tour-panel-${item.id}`}
                role="tabpanel"
                aria-labelledby={`tour-tab-${item.id}`}
                aria-hidden={i !== active}
                className={`pc-shot ${i === active ? "is-active" : ""}`}
                src={item.image}
                alt={item.alt}
                width={1345}
                height={629}
                loading="lazy"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

function Login() {
  const [username, setUsername] = useState(
    () => localStorage.getItem(REMEMBER_KEY) || "",
  );
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(
    () => !!localStorage.getItem(REMEMBER_KEY),
  );
  const [showPassword, setShowPassword] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [userLoading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [errorCount, setErrorCount] = useState(0);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const navigate = useNavigate();
  const { loading, setUser } = useAuth();

  const pageRef = useRef<HTMLDivElement | null>(null);
  const usernameRef = useRef<HTMLInputElement | null>(null);
  // The page is only in the DOM once the session check has finished
  const stepsRef = useRevealOnce<HTMLOListElement>(!loading);
  const splitRef = useRevealOnce<HTMLDivElement>(!loading);
  const ctaRef = useRevealOnce<HTMLDivElement>(!loading);

  // Header state + gentle parallax for the hero photo (one rAF-throttled listener)
  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      setScrolled(y > 24);
      if (!prefersReducedMotion() && pageRef.current) {
        pageRef.current.style.setProperty(
          "--pc-scroll",
          String(Math.min(y, 900)),
        );
      }
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [loading]);

  const scrollToId = (id: string) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
  };

  const goToSignIn = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
    window.setTimeout(
      () => usernameRef.current?.focus({ preventScroll: true }),
      450,
    );
  };

  if (loading) {
    return (
      <div className="auth-loading">
        <div className="auth-loading-card">
          <div className="auth-loader">
            <div className="auth-loader-ring"></div>
            <div className="auth-loader-icon">⛽</div>
          </div>

          <h2>Welcome to PumpCheck</h2>
          <p>Checking your authentication...</p>

          <div className="auth-loading-bar">
            <span></span>
          </div>

          <small>Please wait while we secure your session.</small>
        </div>
      </div>
    );
  }

  const fail = (message: string) => {
    setError(message);
    setErrorCount((c) => c + 1);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (!username.trim() || !password) {
      fail("Please enter your username or email and password to continue.");
      return;
    }

    try {
      setLoading(true);

      // Authenticate with backend - role is automatically determined by backend
      const response = await loginUser({ username: username.trim(), password });
      const userData = response.data.userData;
      setUser(userData);

      if (remember) {
        localStorage.setItem(REMEMBER_KEY, username.trim());
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }

      const userRole = (userData?.userRole || "").toLowerCase();
      console.log("Logged in successfully. User role:", userRole);

      // Match user role to their corresponding dashboard
      if (userRole === "admin") {
        await navigate("/adminDashboard", { replace: true });
      } else if (userRole === "owner") {
        await navigate("/dashboard", { replace: true });
      } else if (userRole === "customer" || userRole === "driver") {
        await navigate("/customerMapView", { replace: true });
      } else {
        await navigate("/dashboard", { replace: true });
      }
    } catch (error: any) {
      console.error("Login failed:", error);
      const serverMessage =
        error.response?.data?.message ||
        "Username or password is incorrect. Check them and try again.";
      fail(serverMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pc" ref={pageRef}>
      {/* ---------------- Header ---------------- */}
      <header className={`pc-nav ${scrolled ? "is-solid" : ""}`}>
        <div className="pc-nav-inner">
          <button
            type="button"
            className="pc-brand"
            onClick={goToSignIn}
            aria-label="PumpCheck, back to top"
          >
            <span className="pc-logo" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16" />
                <path d="M3 21h12" />
                <path d="M7 8h4" />
                <path d="M14 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8l-3-3" />
              </svg>
            </span>
            <span className="pc-brand-name">PumpCheck</span>
          </button>

          <nav className="pc-links" aria-label="Page sections">
            <button type="button" onClick={() => scrollToId("who")}>
              Who it's for
            </button>
            <button type="button" onClick={() => scrollToId("tour")}>
              See it work
            </button>
            <button type="button" onClick={() => scrollToId("steps")}>
              How it works
            </button>
          </nav>

          <div className="pc-nav-actions">
            <Link to="/register" className="pc-nav-register">
              Create account
            </Link>
            <button type="button" className="pc-nav-signin" onClick={goToSignIn}>
              Sign in
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* ---------------- Hero ---------------- */}
        <section className="pc-hero" aria-labelledby="pc-hero-title">
          <div className="pc-hero-photo" aria-hidden="true">
            <img src={nightStation} alt="" className="pc-hero-img" />
            <span className="pc-hero-fade" />
          </div>

          <div className="pc-hero-inner">
            <div className="pc-hero-copy">
              <h1 id="pc-hero-title" className="pc-headline">
                Know what's at the pump before you drive there.
              </h1>
              <p className="pc-lede">
                PumpCheck shows live petrol, diesel and kerosene stock at filling
                stations across Sri Lanka. Check a station, book your fuel and
                pay online, all before you leave home.
              </p>

              <LiveStockDemo />
            </div>

            <section
              className="pc-signin"
              id="signin"
              aria-labelledby="pc-signin-title"
            >
              <h2 id="pc-signin-title" className="pc-signin-title">
                Sign in to PumpCheck
              </h2>
              <p className="pc-signin-sub">
                Drivers, station owners and admins all sign in here. We open the
                right dashboard for you.
              </p>

              <form onSubmit={handleLogin} noValidate>
                {error && (
                  <div key={errorCount} className="pc-error" role="alert">
                    <svg
                      viewBox="0 0 24 24"
                      width="18"
                      height="18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ flexShrink: 0 }}
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="12" />
                      <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    <span>{error}</span>
                  </div>
                )}

                <div className="pc-field">
                  <label htmlFor="username">Username or email</label>
                  <div className="pc-input">
                    <FiUser className="pc-input-icon" aria-hidden="true" />
                    <input
                      id="username"
                      ref={usernameRef}
                      type="text"
                      autoComplete="username"
                      placeholder="e.g. admin or john@example.com"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </div>
                </div>

                <div className="pc-field">
                  <label htmlFor="password">Password</label>
                  <div className="pc-input">
                    <FiLock className="pc-input-icon" aria-hidden="true" />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyUp={(e) => setCapsOn(e.getModifierState("CapsLock"))}
                      onBlur={() => setCapsOn(false)}
                    />
                    <button
                      type="button"
                      className="pc-eye"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <FiEyeOff size={18} aria-hidden="true" />
                      ) : (
                        <FiEye size={18} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {capsOn && (
                    <p className="pc-caps">
                      Caps Lock is on. Passwords are case sensitive.
                    </p>
                  )}
                </div>

                <div className="pc-options">
                  <label className="pc-remember">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                    />
                    <span>Remember my username</span>
                  </label>
                  <button
                    className="pc-textlink"
                    type="button"
                    onClick={() => setShowForgotPassword(true)}
                  >
                    Forgot password?
                  </button>
                </div>

                <button type="submit" className="pc-submit" disabled={userLoading}>
                  {userLoading ? (
                    <span className="pc-submit-inner">
                      <span className="pc-spinner" aria-hidden="true" />
                      Signing in...
                    </span>
                  ) : (
                    <span className="pc-submit-inner">
                      Sign in
                      <FiArrowRight size={18} aria-hidden="true" />
                    </span>
                  )}
                </button>
              </form>

              {showForgotPassword && (
                <ForgotPassword onClose={() => setShowForgotPassword(false)} />
              )}

              <p className="pc-switch">
                New to PumpCheck?{" "}
                <Link to="/register" className="pc-textlink">
                  Create an account
                </Link>
              </p>
            </section>
          </div>
        </section>

        {/* ---------------- Who it's for ---------------- */}
        <section
          className="pc-section pc-who"
          id="who"
          aria-labelledby="pc-who-title"
        >
          <div className="pc-container">
            <h2 id="pc-who-title" className="pc-h2">
              One app for the driver and the person running the pump
            </h2>

            <div ref={splitRef} className="pc-split pc-reveal">
              <div className="pc-col">
                <h3 className="pc-h3">For drivers</h3>
                <p className="pc-col-lede">
                  Stop driving from station to station hoping they have fuel.
                </p>
                <ul className="pc-points">
                  {DRIVER_POINTS.map((p) => {
                    const Icon = p.icon;
                    return (
                      <li key={p.title}>
                        <span className="pc-point-icon">
                          <Icon size={20} aria-hidden="true" />
                        </span>
                        <div>
                          <h4>{p.title}</h4>
                          <p>{p.text}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="pc-col">
                <h3 className="pc-h3">For station owners</h3>
                <p className="pc-col-lede">
                  Keep drivers informed and your books tidy from one place.
                </p>
                <ul className="pc-points">
                  {OWNER_POINTS.map((p) => {
                    const Icon = p.icon;
                    return (
                      <li key={p.title}>
                        <span className="pc-point-icon">
                          <Icon size={20} aria-hidden="true" />
                        </span>
                        <div>
                          <h4>{p.title}</h4>
                          <p>{p.text}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------- Product tour ---------------- */}
        <section
          className="pc-section pc-tour-section"
          id="tour"
          aria-labelledby="pc-tour-title"
        >
          <div className="pc-container">
            <h2 id="pc-tour-title" className="pc-h2">
              See PumpCheck at work
            </h2>
            <ProductTour />
          </div>
        </section>

        {/* ---------------- How it works ---------------- */}
        <section
          className="pc-section pc-steps-section"
          id="steps"
          aria-labelledby="pc-steps-title"
        >
          <div className="pc-container">
            <h2 id="pc-steps-title" className="pc-h2">
              From empty tank to full in three steps
            </h2>

            <ol ref={stepsRef} className="pc-steps pc-reveal">
              {STEPS.map((step, i) => (
                <li
                  key={step.title}
                  className="pc-step"
                  style={{ ["--i" as string]: i }}
                >
                  <span className="pc-step-num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ---------------- Final call to action ---------------- */}
        <section className="pc-cta" aria-labelledby="pc-cta-title">
          <img src={forecourt} alt="" className="pc-cta-img" loading="lazy" />
          <div className="pc-cta-shade" aria-hidden="true" />
          <div ref={ctaRef} className="pc-cta-inner pc-reveal">
            <h2 id="pc-cta-title" className="pc-cta-title">
              Your next fill-up, planned.
            </h2>
            <p className="pc-cta-text">
              Join PumpCheck as a driver or register your station today.
            </p>
            <div className="pc-cta-actions">
              <Link to="/register" className="pc-btn pc-btn--solid">
                <FiCheckCircle size={18} aria-hidden="true" />
                Create an account
              </Link>
              <button
                type="button"
                className="pc-btn pc-btn--ghost"
                onClick={goToSignIn}
              >
                I already have an account
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="pc-footer">
        <div className="pc-footer-inner">
          <span className="pc-footer-brand">PumpCheck</span>
          <span className="pc-footer-note">
            Live fuel availability for Sri Lanka. &copy; {new Date().getFullYear()}
          </span>
        </div>
      </footer>
    </div>
  );
}

export default Login;
