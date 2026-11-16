"use client";

import { useState } from "react";

import { accountApi } from "@/lib/account-api";
import { ApiError } from "@/lib/api";

/**
 * Sign-in — do kadam, do khaane.
 *
 *   1. Email     → hum ek chhe-ank ka code bhejte hain
 *   2. Code      → session ban jaata hai
 *
 * Password kahin nahi. Wajah `account-api.ts` ke sar pe likhi hai.
 *
 * Ek baat jaan-bujh ke: pata pehle se registered ho ya bilkul naya,
 * jawab ek jaisa hi dikhta hai — "code bhej diya". Ise ULTA batane ka
 * matlab hota kisi ko ye tareeka de dena ki wo check kar sake ki
 * falaan email is dukaan pe hai ya nahi.
 */
export function SignInPanel({ onSignedIn }: { onSignedIn: () => void }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  /* Sirf local dev pe bharta hai — API production mein ye bhejta hi nahi. */
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setError("Enter a valid email address.");
      return;
    }

    setBusy(true);
    try {
      const { challengeId, devCode } = await accountApi.requestCode(address);
      setChallengeId(challengeId);
      setDevCode(devCode);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not send the code. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the 6-digit code from your email.");
      return;
    }

    setBusy(true);
    try {
      await accountApi.verifyCode(challengeId!, code.trim());
      onSignedIn();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That code did not work. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dn-ord-signin">
      <h2 className="dn-ord-signin-title">
        {challengeId ? "Check your email" : "Sign in to see your orders"}
      </h2>

      <p className="dn-ord-signin-sub">
        {challengeId ? (
          <>
            We sent a 6-digit code to <b>{email.trim()}</b>. It expires in 10 minutes.
          </>
        ) : (
          "Use the same email you ordered with — your past orders are already waiting there."
        )}
      </p>

      {challengeId ? (
        <form className="dn-ord-signin-form" onSubmit={verify}>
          <input
            aria-label="6-digit code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="dn-ord-input dn-ord-code"
            autoFocus
          />
          <button type="submit" disabled={busy} className="dn-ord-btn">
            {busy ? "Checking…" : "Sign in"}
          </button>
        </form>
      ) : (
        <form className="dn-ord-signin-form" onSubmit={sendCode}>
          <input
            aria-label="Email address"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="dn-ord-input"
          />
          <button type="submit" disabled={busy} className="dn-ord-btn">
            {busy ? "Sending…" : "Send code"}
          </button>
        </form>
      )}

      {/* ---- Sirf development ----
          Bina SMS provider ke code kahin pahunchta hi nahi, aur server
          log se uthana koi tareeka nahi hai — wahi wajah hai jiski
          wajah se sign-in kabhi test hi nahi hota. Production API ye
          field bhejta hi nahi, isliye yahan dikhane ko kuch hota hi
          nahi. */}
      {devCode && (
        <p className="dn-ord-dev">
          <b>Development</b> — no SMS provider is configured, so nothing was sent.
          <span className="dn-ord-devcode">{devCode}</span>
        </p>
      )}

      {error && (
        <p className="dn-ord-err" role="alert">
          {error}
        </p>
      )}

      {challengeId && !busy && (
        // Wapas jaane ka raasta. Bina iske, ek typo wale pate ke baad
        // user phansa reh jaata hai aur page reload karne ke alawa kuch
        // nahi bacha hota.
        <button
          type="button"
          className="dn-ord-back"
          onClick={() => {
            setChallengeId(null);
            setCode("");
            setError("");
            setDevCode(null);
          }}
        >
          Use a different email
        </button>
      )}
    </div>
  );
}
