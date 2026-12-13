import React, { useState } from "react";
import { categories, dateTime, Field, Modal, money } from "./shared.jsx";
const titles = {
  book: "Book tickets",
  cancel: "Cancel booking",
  add: "Add event",
  edit: "Edit event",
  seats: "Add seats",
  delete: "Delete event",
};
const submitLabels = {
  book: "Confirm booking",
  cancel: "Confirm cancellation",
  add: "Save event",
  edit: "Save event",
  seats: "Add seats",
  delete: "Delete event",
};
function localDate(value) {
  if (!value) return "";
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 19);
}
export default function Action({ action, call, close, done, now }) {
  const { type, item = {} } = action;
  const [quantity, setQuantity] = useState("1"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const editing = type === "edit" || type === "add";
  const event = type === "cancel" ? item.event : item;
  const started =
    (type === "book" || type === "cancel") && Date.parse(event.startsAt) <= now;
  async function submit(e) {
    e.preventDefault();
    if (busy || started) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      const path = "/events/" + item.id;
      if (editing) {
        const payload = {
          ...values,
          ticketPrice: Number(values.ticketPrice),
          startsAt: new Date(values.startsAt).toISOString(),
        };
        if (type === "add")
          payload.seatsAvailable = Number(values.seatsAvailable);
        await call(
          type === "add" ? "/events" : path,
          type === "add" ? "POST" : "PUT",
          payload,
        );
      } else if (type === "book")
        await call(path + "/book", "POST", { tickets: Number(quantity) });
      else if (type === "seats")
        await call(path + "/add-seats", "POST", { seats: Number(quantity) });
      else if (type === "cancel")
        await call("/bookings/" + item.id + "/cancel", "POST", {});
      else await call(path, "DELETE");
      done(
        {
          book: "Booking confirmed.",
          cancel: "Booking cancelled.",
          add: "Event added.",
          edit: "Event updated.",
          seats: "Seats added.",
          delete: "Event deleted.",
        }[type],
      );
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <Modal title={titles[type]} onClose={close} busy={busy}>
      <form onSubmit={submit}>
        {editing ? (
          <div className="form-grid">
            <Field
              label="Event name"
              name="name"
              defaultValue={item.name}
              required
              maxLength={160}
            />
            <Field
              label="Event code"
              name="code"
              defaultValue={item.code}
              required
              maxLength={40}
            />
            <Field
              label="Venue"
              name="venue"
              defaultValue={item.venue}
              required
              maxLength={160}
            />
            <Field
              label="Category"
              name="category"
              list="category-list"
              defaultValue={item.category || "concert"}
              required
              maxLength={60}
            />
            <datalist id="category-list">
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </datalist>
            <Field
              label="Starts at"
              type="datetime-local"
              name="startsAt"
              step="1"
              defaultValue={localDate(item.startsAt)}
              required
            />
            <Field
              label="Ticket price"
              type="number"
              name="ticketPrice"
              step=".01"
              min="0"
              max="10000000"
              defaultValue={item.ticketPrice}
              required
            />
            {type === "add" && (
              <Field
                label="Available seats"
                type="number"
                name="seatsAvailable"
                min="0"
                max="1000000"
                required
              />
            )}
          </div>
        ) : (
          <>
            <div className="summary">
              <strong>{event.name}</strong>
              <p>
                {event.venue} · {dateTime(event.startsAt)}
              </p>
            </div>
            {type === "book" && (
              <>
                <Field
                  label="Number of tickets"
                  type="number"
                  min="1"
                  max={Math.min(item.seatsAvailable, 1000000)}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  required
                />
                <div className="total">
                  <span>Total</span>
                  <strong>{money(Number(quantity) * item.ticketPrice)}</strong>
                </div>
              </>
            )}
            {type === "seats" && (
              <Field
                label="Seats to add"
                type="number"
                min="1"
                max="1000000"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            )}
            {type === "cancel" && (
              <p>
                Your {item.tickets === 1 ? "ticket will" : "tickets will"} be
                returned to the available seats.
              </p>
            )}
            {type === "delete" && (
              <p>
                This event will be removed from the program. Existing bookings
                stay in their owners’ history.
              </p>
            )}
          </>
        )}
        {(error || started) && (
          <p role="alert" className="error">
            {error || "This event has already started."}
          </p>
        )}
        <button disabled={busy || started} className="primary wide">
          {busy ? "Saving…" : submitLabels[type]}{" "}
          <span aria-hidden="true">↗</span>
        </button>
      </form>
    </Modal>
  );
}
