"use client";

import { useEffect, useState } from "react";

import { Card, ErrorNote, PageHeader, SuccessNote } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { adminApi, ApiError } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

/**
 * Store settings.
 *
 * Sirf wahi keys dikhate hain jo admin ko sach mein badalni hoti hain, group
 * ke saath aur seedhi-saadi labels mein. Baaki keys (GST ki internal wali,
 * OTP ke timings) API mein hain par yahan nahi — un tak pahunchne ke liye
 * wajah honi chahiye, galti se badalna nahi chahiye.
 */
const GROUPS: {
  title: string;
  note?: string;
  fields: { key: string; label: string; hint?: string; type?: "text" | "number" | "toggle" }[];
}[] = [
  {
    title: "Shipping",
    fields: [
      {
        key: "shipping.flat_rate",
        label: "Flat shipping charge (₹)",
        type: "number",
        hint: "Har order pe lagta hai, jab tak free na ho jaaye.",
      },
      {
        key: "shipping.free_above",
        label: "Free shipping above (₹)",
        type: "number",
        hint: "Isse upar ke order pe shipping free. Khaali chhodo to kabhi free nahi.",
      },
    ],
  },
  {
    title: "Cart limits",
    note: "Ek order mein zyada se zyada kitna liya jaa sakta hai.",
    fields: [
      { key: "cart.max_qty_per_product", label: "Max quantity per product", type: "number" },
      { key: "cart.max_qty_per_bundle", label: "Max quantity per gift box", type: "number" },
      {
        key: "cart.reservation_minutes",
        label: "Hold stock for (minutes)",
        type: "number",
        hint: "Checkout shuru hone par itni der stock rok kar rakha jaata hai.",
      },
    ],
  },
  {
    title: "Store",
    fields: [
      {
        key: "store.is_open",
        label: "Accepting orders",
        type: "toggle",
        hint: "Band karo to checkout ruk jaayega. Site dikhti rahegi.",
      },
      {
        key: "analytics.enabled",
        label: "Track product analytics",
        type: "toggle",
        hint: "Band karo to views aur cart adds ginna band ho jaayega.",
      },
    ],
  },
  {
    title: "GST",
    note: "Invoice pe chhapne wali details. CA se confirm karke bharo.",
    fields: [
      { key: "gst.seller_legal_name", label: "Legal entity name" },
      { key: "gst.seller_gstin", label: "GSTIN", hint: "15 characters. Khaali hai to invoice pe nahi aayega." },
      { key: "gst.seller_address", label: "Registered address" },
      {
        key: "gst.seller_state_code",
        label: "Seller state code",
        hint: "23 = Madhya Pradesh. Isse tay hota hai CGST+SGST lagega ya IGST.",
      },
    ],
  },
];

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Record<string, string> | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    adminApi
      .settings()
      .then((s) => {
        if (cancelled) return;
        setSettings(s);
        setDraft(s);
      })
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.message : "Could not load."));

    return () => {
      cancelled = true;
    };
  }, []);

  const changed = settings
    ? Object.keys(draft).filter((k) => draft[k] !== settings[k])
    : [];

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(null);

    try {
      // Sirf badle hue keys bhejte hain — har save pe poori list bhejna
      // audit log ko bekaar entries se bhar deta hai
      for (const key of changed) {
        await adminApi.setSetting(key, draft[key]);
      }

      setSettings({ ...settings, ...draft } as Record<string, string>);
      setSaved(`${changed.length} setting${changed.length === 1 ? "" : "s"} save ho gayi.`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Ye sab turant live ho jaata hai — deploy ki zarurat nahi"
        action={
          changed.length > 0 && (
            <Button variant="brand" size="brand" disabled={busy} onClick={save}>
              {busy ? "Saving…" : `Save ${changed.length} change${changed.length === 1 ? "" : "s"}`}
            </Button>
          )
        }
      />

      <ErrorNote message={error} />
      <SuccessNote message={saved} />

      {!settings ? (
        <p className="text-body-sm opacity-50">Loading…</p>
      ) : (
        <div className="flex max-w-2xl flex-col gap-6">
          {GROUPS.map((group) => (
            <Card key={group.title} className="p-6">
              <h2 className="text-h4">{group.title}</h2>
              {group.note && <p className="mt-1 text-body-sm opacity-60">{group.note}</p>}

              <div className="mt-5 flex flex-col gap-5">
                {group.fields
                  // Jo key backend mein hai hi nahi, use mat dikhao
                  .filter((f) => f.key in settings)
                  .map((field) => (
                    <div key={field.key}>
                      {field.type === "toggle" ? (
                        <label className="flex cursor-pointer items-center gap-3">
                          <input
                            type="checkbox"
                            checked={draft[field.key] === "true"}
                            onChange={(e) =>
                              setDraft({ ...draft, [field.key]: e.target.checked ? "true" : "false" })
                            }
                            className="size-4"
                          />
                          <span className="text-body-sm">{field.label}</span>
                        </label>
                      ) : (
                        <>
                          <label className="text-body-sm opacity-70">{field.label}</label>
                          <input
                            type={field.type === "number" ? "number" : "text"}
                            value={draft[field.key] ?? ""}
                            onChange={(e) => setDraft({ ...draft, [field.key]: e.target.value })}
                            className={cn(
                              "mt-2 w-full rounded-[6.8px] border bg-paper px-3 py-2 text-body-sm outline-none",
                              draft[field.key] !== settings[field.key]
                                ? "border-brand"
                                : "border-black/15 focus:border-black",
                            )}
                          />
                        </>
                      )}
                      {field.hint && (
                        <p className="mt-1 text-body-sm opacity-50">{field.hint}</p>
                      )}
                    </div>
                  ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
