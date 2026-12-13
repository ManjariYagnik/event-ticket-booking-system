import React, { useEffect, useRef } from "react";

export async function request(path, method = "GET", body, token, signal) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const res = await fetch("/api" + path, {
    method,
    headers,
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const error = new Error(
      data.error || "The request failed. Please try again.",
    );
    error.status = res.status;
    throw error;
  }
  return res.status === 204 ? null : res.json();
}
export const money = (n) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n,
  );
export const dateTime = (value) =>
  new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export const categories = ["concert", "conference", "sports", "theatre"];
export function Brand() {
  return (
    <span className="brand">
      <i className="ticket-icon" aria-hidden="true" /> Admit One
      <span className="brand-dot">.</span>
    </span>
  );
}
export function Modal({ title, onClose, children, busy }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id="modal-title">{title}</h2>
        <button
          type="button"
          className="close"
          aria-label="Close dialog"
          disabled={busy}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Poster({ category, code, large = false }) {
  const kind = categories.includes(category) ? category : "theatre";
  return (
    <div
      aria-hidden="true"
      className={"poster art-" + kind + (large ? " poster-large" : "")}
    >
      <div className="artwork">
        <i />
        <b />
        <em />
      </div>
      <div className="poster-stub">
        <span>{code}</span>
        <i className="barcode" />
      </div>
    </div>
  );
}
export function Field({ label, children, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children || <input {...props} />}
    </label>
  );
}
