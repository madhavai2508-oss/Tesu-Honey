"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Eye, EyeOff } from "lucide-react";

import { ErrorNote, inputClass } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { adminApi, adminAuth, ApiError } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  /** Local dev ke credentials — button inhi ko dobara bharta hai */
  const [devCreds, setDevCreds] = useState<{ email: string; password: string } | null>(null);

  /**
   * In LOCAL DEV the login form fills itself in.
   *
   * There are two locks, and both must open for this to run:
   *
   *   1. `process.env.NODE_ENV` — Next substitutes the literal string
   *      "production" at build time, so in a production build this
   *      condition becomes `"production" !== "production"` and the
   *      minifier drops the whole block. That is exactly why both env
   *      vars are read INSIDE this block: read outside it, their values
   *      would sit in the bundle as strings even though the code never
   *      runs.
   *
   *   2. hostname — localhost only. Even if a dev build were somehow
   *      served from a real server, it would not fill in a password.
   *
   * This lives in a `useEffect` rather than in the initial `useState`
   * value: `window` does not exist on the server, so the server would
   * send an empty form and the client would build a filled one — a
   * hydration mismatch.
   *
   * On dihat.in the password ALWAYS has to be typed. The admin portal
   * changes prices, stock, orders and refunds; a pre-filled form means
   * whoever reached this URL is already inside.
   */
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    if (!["localhost", "127.0.0.1", "::1"].includes(window.location.hostname)) return;

    const devEmail = process.env.NEXT_PUBLIC_DEV_ADMIN_EMAIL;
    const devPassword = process.env.NEXT_PUBLIC_DEV_ADMIN_PASSWORD;
    if (!devEmail || !devPassword) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only check; mount pe ek hi baar
    setDevCreds({ email: devEmail, password: devPassword });
    setEmail(devEmail);
    setPassword(devPassword);
  }, []);

  /** The seeded password must be changed at first sign-in */
  const [mustChange, setMustChange] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  async function onSignIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      const result = await adminApi.login(email.trim(), password);
      adminAuth.save(result.accessToken, result.refreshToken, result.user);

      if (result.mustChangePassword) {
        // Seeded credential ek hi baar ke liye hai — aage badhne se pehle badlo
        setMustChange(true);
        return;
      }

      router.replace("/admin");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function onChangePassword(e: React.FormEvent) {
    e.preventDefault();

    if (newPassword.length < 12) {
      setError("Choose a password of at least 12 characters.");
      return;
    }
    if (newPassword !== confirm) {
      setError("The two passwords do not match.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      await adminApi.changePassword(password, newPassword);
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not change the password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--ad-canvas)] p-6">
      {/* Card thoda upar rakha hai (pb zyada) — bilkul beech mein rakhne se
          screen pe neeche ki taraf jhukta lagta hai */}
      <div className="ad-card w-full max-w-[380px] px-7 pb-7 pt-8">
        <div className="mb-6">
          <h1 className="ad-title">Dihat</h1>
          <p className="ad-label mt-2">Admin</p>
        </div>

        {mustChange ? (
          <>
            <p className="ad-meta mb-5">Set a new password before continuing.</p>
            <form onSubmit={onChangePassword} className="flex flex-col gap-4">
              <Field
                id="newPassword"
                label="New password"
                type="password"
                value={newPassword}
                onChange={setNewPassword}
                autoComplete="new-password"
                hint="At least 12 characters."
              />
              <Field
                id="confirm"
                label="Confirm password"
                type="password"
                value={confirm}
                onChange={setConfirm}
                autoComplete="new-password"
              />
              <ErrorNote message={error || null} />
              <Button type="submit" variant="brand" size="brand" disabled={busy}>
                {busy ? "Saving…" : "Save and continue"}
              </Button>
            </form>
          </>
        ) : (
          <form onSubmit={onSignIn} className="flex flex-col gap-4">
            <Field
              id="email"
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              autoComplete="username"
            />
            <Field
              id="password"
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
            />
            <ErrorNote message={error || null} />

            {/* Visible in LOCAL DEV only — `devCreds` is populated solely
                when the build is not production AND the host is localhost
                (see the effect above). On dihat.in this button does not
                exist at all; it would be an open invitation.

                Why it is needed: when a session expires the page is not
                reloaded, only an error appears — and the autofill runs on
                mount alone. The form was then left empty and the password
                had to be typed by hand. */}
            {/* The `process.env.NODE_ENV` check is deliberately repeated
                here rather than relying on `devCreds` alone.

                `devCreds` is runtime state, which means the JSX stays in
                the bundle whether or not it ever renders. The string
                "Fill dev credentials" was in fact findable in the built
                bundle (not the credentials, just that text) — enough to
                tell someone such a door exists.

                Next substitutes "production" for NODE_ENV at build time,
                so in production this condition is `false`, the minifier
                removes the whole block, and not a trace is left. */}
            {process.env.NODE_ENV !== "production" && devCreds && (
              <button
                type="button"
                onClick={() => {
                  setEmail(devCreds.email);
                  setPassword(devCreds.password);
                  setError("");
                }}
                className="ad-meta self-start text-[length:var(--ad-fs-sm)] underline underline-offset-4 transition-opacity hover:opacity-70"
              >
                Fill dev credentials
              </button>
            )}

            <Button type="submit" variant="brand" size="brand" disabled={busy} className="mt-1">
              {busy ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  type,
  value,
  onChange,
  autoComplete,
  hint,
}: {
  id: string;
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  hint?: string;
}) {
  const [reveal, setReveal] = useState(false);
  const isPassword = type === "password";

  return (
    <div>
      <label htmlFor={id} className="ad-label mb-1.5 block">
        {label}
      </label>

      <div className="relative">
        <input
          id={id}
          /* Revealing switches the type to "text" — autoComplete is left
             as it is so the browser's password manager is not confused */
          type={isPassword && reveal ? "text" : type}
          value={value}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          className={cn(inputClass, isPassword && "pr-10")}
        />

        {/* Catching a typo in a masked password is impossible, so it can
            be revealed. The touch target is a full 44px. */}
        {isPassword && (
          <button
            type="button"
            onClick={() => setReveal((r) => !r)}
            aria-label={reveal ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[var(--ad-ink-faint)] transition-colors hover:text-ink"
          >
            {reveal ? (
              <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {hint && <p className="ad-meta mt-1.5 text-[length:var(--ad-fs-sm)]">{hint}</p>}
    </div>
  );
}
