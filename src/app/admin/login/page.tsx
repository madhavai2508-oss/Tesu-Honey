"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { adminApi, adminAuth, ApiError } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  /** Pehli baar login pe seeded password badalna zaroori hai */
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
    <div className="flex min-h-screen items-center justify-center bg-brand-tint p-6">
      <div className="w-full max-w-sm rounded-[6.8px] border border-black/10 bg-paper p-8">
        <h1 className="text-h4">Dihat Admin</h1>

        {mustChange ? (
          <>
            <p className="mt-2 text-body-sm opacity-70">
              Set a new password before continuing.
            </p>
            <form onSubmit={onChangePassword} className="mt-6 flex flex-col gap-4">
              <Field
                id="newPassword"
                label="New password"
                type="password"
                value={newPassword}
                onChange={setNewPassword}
                autoComplete="new-password"
              />
              <Field
                id="confirm"
                label="Confirm password"
                type="password"
                value={confirm}
                onChange={setConfirm}
                autoComplete="new-password"
              />
              {error && <p className="text-body-sm text-destructive">{error}</p>}
              <Button type="submit" variant="brand" size="brand" disabled={busy} className="mt-2">
                {busy ? "Saving…" : "Save and continue"}
              </Button>
            </form>
          </>
        ) : (
          <form onSubmit={onSignIn} className="mt-6 flex flex-col gap-4">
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
            {error && <p className="text-body-sm text-destructive">{error}</p>}
            <Button type="submit" variant="brand" size="brand" disabled={busy} className="mt-2">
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
}: {
  id: string;
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-body-sm opacity-70">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "mt-2 w-full border-b border-black/20 bg-transparent py-2.5 text-body",
          "outline-none transition-colors focus:border-black",
        )}
      />
    </div>
  );
}
