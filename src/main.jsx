import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/bricolage-grotesque/wght.css";
import "@fontsource/space-mono/latin-400.css";
import "./style.css";
import Auth from "./Auth.jsx";
import Action from "./Action.jsx";
import { Brand, request } from "./shared.jsx";
import { AdminRow, BookingCard, EventCard, Filters } from "./Program.jsx";

function storedSession() {
  try {
    const v = JSON.parse(sessionStorage.getItem("admit-one"));
    return v?.token && v.user?.email ? v : null;
  } catch {
    return null;
  }
}
function currentView(admin) {
  const hash = location.hash.slice(1);
  return hash === "bookings" || (hash === "manage" && admin) ? hash : "program";
}
function Dashboard({ session, signOut }) {
  const admin = session.user.role === "admin";
  const [view, setView] = useState(() => currentView(admin)),
    [filters, setFilters] = useState({});
  const [rows, setRows] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [action, setAction] = useState(null),
    [version, setVersion] = useState(0),
    [notice, setNotice] = useState("");
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const sync = () => {
      const next = currentView(admin);
      if (next === view) return;
      setLoading(true);
      setRows([]);
      setView(next);
      setAction(null);
      setNotice("");
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [admin, view]);
  const call = useCallback(
    async (path, method, body, signal) => {
      try {
        return await request(path, method, body, session.token, signal);
      } catch (e) {
        if (e.status === 401) signOut("Your session expired. Sign in again.");
        throw e;
      }
    },
    [session.token, signOut],
  );
  const search = new URLSearchParams(
    Object.entries(filters).filter(([, v]) => v),
  ).toString();
  const endpoint =
    view === "bookings"
      ? "/bookings/me"
      : view === "manage"
        ? "/events?scope=all"
        : "/events/search?" + search;
  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError("");
    const timer = setTimeout(
      async () => {
        try {
          const data = await call(endpoint, "GET", undefined, abort.signal);
          if (!abort.signal.aborted) setRows(data);
        } catch (e) {
          if (!abort.signal.aborted) setError(e.message);
        } finally {
          if (!abort.signal.aborted) setLoading(false);
        }
      },
      view === "program" ? 100 : 0,
    );
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [endpoint, call, version, view]);
  function navigate(next) {
    if (next !== view) location.hash = next;
  }
  const open = (type, item) => setAction({ type, item });
  const views = {
    program: "Program",
    bookings: "My bookings",
    ...(admin ? { manage: "Manage events" } : {}),
  };
  const headings = {
    program: "The program",
    bookings: "My bookings",
    manage: "Manage events",
  };
  return (
    <>
      <header className="topbar">
        <div className="top-inner">
          <Brand />
          <nav aria-label="Main navigation">
            {Object.entries(views).map(([id, label]) => (
              <button
                key={id}
                aria-current={view === id ? "page" : undefined}
                onClick={() => navigate(id)}
              >
                {label}
              </button>
            ))}
          </nav>
          <button className="signout" onClick={() => signOut("")}>
            Sign out <span aria-hidden="true">↗</span>
          </button>
        </div>
      </header>
      <main className="dashboard">
        <div className="page-title">
          <div>
            <div className="eyebrow">
              <i />
              {view === "program"
                ? "EVENT DIRECTORY"
                : view === "manage"
                  ? "BOX OFFICE"
                  : "TICKET WALLET"}
            </div>
            <h1>
              {headings[view]}
              <span>.</span>
            </h1>
          </div>
          {view === "manage" ? (
            <button className="primary" onClick={() => open("add")}>
              Add event
            </button>
          ) : (
            <div className="issue-date">
              <i className="barcode" />
              {new Date(now).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </div>
          )}
        </div>
        {view === "program" && (
          <Filters
            filters={filters}
            change={(key, val) =>
              setFilters((prev) => ({ ...prev, [key]: val }))
            }
            reset={() => setFilters({})}
          />
        )}
        {notice && (
          <p role="status" className="notice">
            {notice}
          </p>
        )}
        {loading ? (
          <p role="status" className="empty">
            Loading…
          </p>
        ) : error ? (
          <div className="empty">
            <p role="alert">{error}</p>
            <button
              className="text-button"
              onClick={() => setVersion((v) => v + 1)}
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="section-label">
              <span>
                {view === "program"
                  ? "Upcoming events"
                  : view === "manage"
                    ? "Event inventory"
                    : "Booking history"}
              </span>
              <span>{rows.length.toString().padStart(2, "0")}</span>
            </div>
            {rows.length === 0 ? (
              <div className="empty">
                <h2>
                  {view === "bookings"
                    ? "No bookings yet."
                    : "No events found."}
                </h2>
                {view === "bookings" ? (
                  <button
                    className="text-button"
                    onClick={() => navigate("program")}
                  >
                    Explore the program
                  </button>
                ) : (
                  view === "program" &&
                  search && (
                    <button
                      className="text-button"
                      onClick={() => setFilters({})}
                    >
                      Reset search
                    </button>
                  )
                )}
              </div>
            ) : (
              <div className={view === "program" ? "cards" : "rows"}>
                {rows.map((row) =>
                  view === "program" ? (
                    <EventCard
                      key={row.id}
                      event={row}
                      now={now}
                      onBook={() => open("book", row)}
                    />
                  ) : view === "bookings" ? (
                    <BookingCard
                      key={row.id}
                      booking={row}
                      now={now}
                      onCancel={() => open("cancel", row)}
                    />
                  ) : (
                    <AdminRow key={row.id} event={row} onAction={open} />
                  ),
                )}
              </div>
            )}
          </>
        )}
      </main>
      {action && (
        <Action
          action={action}
          call={call}
          now={now}
          close={() => setAction(null)}
          done={(msg) => {
            setAction(null);
            setNotice(msg);
            setVersion((v) => v + 1);
          }}
        />
      )}
    </>
  );
}
function App() {
  const [session, setSession] = useState(storedSession),
    [notice, setNotice] = useState("");
  const signOut = useCallback((msg) => {
    sessionStorage.removeItem("admit-one");
    setSession(null);
    setNotice(msg);
    history.replaceState(null, "", location.pathname);
  }, []);
  function enter(value) {
    sessionStorage.setItem("admit-one", JSON.stringify(value));
    setNotice("");
    setSession(value);
  }
  return session ? (
    <Dashboard session={session} signOut={signOut} />
  ) : (
    <Auth notice={notice} onSession={enter} />
  );
}
createRoot(document.getElementById("root")).render(<App />);
