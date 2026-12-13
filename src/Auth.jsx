import React, { useState } from "react";
import { Brand, Field, Poster, request } from "./shared.jsx";
export default function Auth({ onSession, notice }) {
  const [register, setRegister] = useState(false);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      onSession(
        await request(
          "/auth/" + (register ? "register" : "login"),
          "POST",
          data,
        ),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="access">
      <header>
        <Brand />
      </header>
      <main className="access-layout">
        <section className="access-form">
          <div className="eyebrow">
            <i /> BOX OFFICE
          </div>
          <h1>{register ? "Create an account." : "Welcome back."}</h1>
          <p>
            {register
              ? "Join the guest list to browse events and book tickets."
              : "Sign in to book tickets and manage your bookings."}
          </p>
          <form onSubmit={submit}>
            <Field
              label="Email address"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
            />
            <Field
              label="Password"
              name="password"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete={register ? "new-password" : "current-password"}
            />
            {(error || notice) && (
              <p role="alert" className="error">
                {error || notice}
              </p>
            )}
            <button className="primary wide" disabled={busy}>
              {busy ? "Please wait…" : register ? "Create account" : "Sign in"}{" "}
              <span aria-hidden="true">↗</span>
            </button>
          </form>
          <button
            className="text-button"
            onClick={() => {
              setRegister(!register);
              setError("");
            }}
          >
            {register ? "Back to sign in" : "Create an account"}
          </button>
        </section>
        <aside className="access-art" aria-hidden="true">
          <div className="decor-ticket">
            <div className="pass-head">
              <span>ADMIT ONE</span>
              <span>✳</span>
            </div>
            <Poster category="concert" code="LIVE" large />
            <div className="pass-tail">
              GENERAL ADMISSION
              <i className="barcode" />
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
