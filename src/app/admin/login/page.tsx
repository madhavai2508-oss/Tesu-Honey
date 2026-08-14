"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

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
   * LOCAL DEV mein login form apne aap bhar jaata hai.
   *
   * Do taale hain, aur DONO khulne par hi ye chalta hai:
   *
   *   1. `process.env.NODE_ENV` — Next ise build ke waqt seedha
   *      "production" likh deta hai, to production build mein ye
   *      shart `"production" !== "production"` ban jaati hai aur
   *      poora block minifier hata deta hai. Isiliye dono env var
   *      ISI block ke ANDAR padhe gaye hain — bahar padhte to unki
   *      value bundle mein string ban ke reh jaati, chahe code
   *      kabhi chalta hi na.
   *
   *   2. hostname — sirf localhost. Kabhi galti se koi dev build
   *      kisi asli server pe chal gaya, to bhi password nahi
   *      bharega.
   *
   * Ye `useEffect` mein hai, `useState` ki shuruaati value mein
   * nahi: server pe `window` hota hi nahi, to server khaali form
   * bhejta aur client bhara hua banata — hydration mismatch.
   *
   * dihat.in pe password HAMESHA type karna padega. Admin portal se
   * daam, stock, orders aur refund badalte hain; bhara hua form
   * matlab jo bhi is URL tak pahunch gaya, wo andar hai.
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

            {/* Sirf LOCAL DEV mein dikhta hai — `devCreds` tabhi bharta
                hai jab build production ka na ho AUR host localhost ho
                (dekho upar wala effect). dihat.in pe ye button hota hi
                nahi, warna wo "andar aa jao" ka nyota ban jaata.

                Zaroorat kyun padi: session expire hone pe page dobara
                load nahi hota, sirf error dikhta hai — aur autofill
                sirf mount pe chalta hai. Tab form khaali pada rehta
                tha aur password haath se type karna padta tha. */}
            {/* `process.env.NODE_ENV` ki shart JAAN-BUJH KE yahan bhi hai,
                sirf `devCreds` pe nahi chhoda.

                `devCreds` ek runtime state hai — uska matlab hai ki JSX
                bundle mein rehta hai, chahe wo kabhi render na ho. Build
                ke baad bundle mein "Fill dev credentials" likha mil bhi
                raha tha (credentials nahi, sirf ye text). Wo kisi ko
                bata deta hai ki aisa koi darwaza maujood hai.

                NODE_ENV ko Next build ke waqt seedha "production" likh
                deta hai, to production mein ye shart `false` ban jaati
                hai aur minifier poora block hata deta hai — bundle mein
                nishaan tak nahi bachta. */}
            {process.env.NODE_ENV !== "production" && devCreds && (
              <button
                type="button"
                onClick={() => {
                  setEmail(devCreds.email);
                  setPassword(devCreds.password);
                  setError("");
                }}
                className="self-start text-body-sm underline underline-offset-4 opacity-50 transition-opacity hover:opacity-90"
              >
                Fill dev credentials
              </button>
            )}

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
