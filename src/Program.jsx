import React, { useState } from "react";
import { categories, dateTime, money, Poster } from "./shared.jsx";
export function Filters({ filters, change, reset }) {
  const [open, setOpen] = useState(false);
  function input(name, label, type = "text") {
    return (
      <label className="field">
        <span>{label}</span>
        <input
          type={type}
          value={filters[name] || ""}
          min={type === "number" ? "0" : undefined}
          step={type === "number" ? "0.01" : undefined}
          onChange={(e) => change(name, e.target.value)}
        />
      </label>
    );
  }
  return (
    <section aria-label="Event filters" className="filter-bar">
      <div className="search-line">
        <label className="search">
          <i aria-hidden="true" />
          <input
            aria-label="Search by event name"
            placeholder="Search by event name"
            value={filters.name || ""}
            onChange={(e) => change("name", e.target.value)}
          />
        </label>
        <button
          className="secondary"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          Filters <span aria-hidden="true">{open ? "−" : "+"}</span>
        </button>
        {Object.values(filters).some(Boolean) && (
          <button className="text-button" onClick={reset}>
            Clear filters
          </button>
        )}
      </div>
      {open && (
        <div className="filter-options">
          {input("venue", "Venue")}
          {input("category", "Category")}
          {input("from", "From (UTC)", "date")}
          {input("to", "Through (UTC)", "date")}
          {input("minPrice", "Min price ($)", "number")}
          {input("maxPrice", "Max price ($)", "number")}
        </div>
      )}
      <div className="chips">
        {["", ...categories].map((c) => (
          <button
            key={c}
            aria-pressed={(filters.category || "") === c}
            onClick={() => change("category", c)}
          >
            {c || "All events"}
          </button>
        ))}
      </div>
    </section>
  );
}
export function EventCard({ event, now, onBook }) {
  const started = Date.parse(event.startsAt) <= now;
  return (
    <article className="event-card">
      <Poster category={event.category} code={event.code} />
      <div className="card-body">
        <div className="eyebrow">
          <i />
          {event.category}
        </div>
        <h2>{event.name}</h2>
        <p className="venue">{event.venue}</p>
        <p className="event-time">{dateTime(event.startsAt)}</p>
        <div className="card-footer">
          <div>
            <strong>
              {event.ticketPrice ? money(event.ticketPrice) : "Free"}
            </strong>
            <small>{event.seatsAvailable} seats left</small>
          </div>
          <button
            className="book"
            disabled={started || !event.seatsAvailable}
            onClick={onBook}
          >
            {started
              ? "Started"
              : event.seatsAvailable
                ? "Book tickets"
                : "Sold out"}
            {!started && event.seatsAvailable > 0 && (
              <span aria-hidden="true">↗</span>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
export function BookingCard({ booking: b, now, onCancel }) {
  return (
    <article className="booking-card">
      <Poster category={b.event.category} code={b.event.code} />
      <div className="booking-info">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="eyebrow">BOOKING #{b.id}</div>
          <span className={"status " + b.status}>
            {b.status === "confirmed" ? "Confirmed" : "Cancelled"}
          </span>
        </div>
        <h2>{b.event.name}</h2>
        <p>
          {b.event.venue} · {dateTime(b.event.startsAt)}
        </p>
        <div className="booking-bottom">
          <div>
            <strong>
              {b.tickets} {b.tickets === 1 ? "ticket" : "tickets"} ·{" "}
              {money(b.totalPrice)}
            </strong>
            <small>Booked {dateTime(b.bookedAt)}</small>
          </div>
          {b.status === "confirmed" && Date.parse(b.event.startsAt) > now && (
            <button className="secondary" onClick={onCancel}>
              Cancel booking
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
export function AdminRow({ event, onAction }) {
  return (
    <article className="admin-row">
      <div>
        <div className="eyebrow">
          {event.code} / {event.category}
        </div>
        <h2>{event.name}</h2>
        <p>
          {event.venue} · {dateTime(event.startsAt)}
        </p>
      </div>
      <div className="admin-actions">
        <strong>{event.seatsAvailable} seats</strong>
        {[
          ["edit", "Edit"],
          ["seats", "Add seats"],
          ["delete", "Delete"],
        ].map(([type, label]) => (
          <button
            key={type}
            className="secondary"
            onClick={() => onAction(type, event)}
          >
            {label}
          </button>
        ))}
      </div>
    </article>
  );
}
