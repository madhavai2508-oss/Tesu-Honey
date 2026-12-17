"use client";

import { useEffect, useState } from "react";

import {
  Card,
  CardHeader,
  ErrorNote,
  inputClass,
  LoadingRows,
  PageHeader,
  SuccessNote,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { adminApi, ApiError } from "@/lib/admin-api";
import { cn } from "@/lib/utils";

/**
 * Store settings.
 *
 * Only the keys an admin genuinely needs are shown, grouped and under plain
 * labels. The rest (the internal GST keys, the OTP timings) exist in the API
 * but not here — reaching them should take a reason, not a stray click.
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
        key: "shipping.slabs",
        label: "Shipping by number of jars",
        hint: "jars=charge, comma separated: “2=149,3=199,5=249,7=349,10=449” means up to 2 jars ₹149, 3 jars ₹199, 4–5 jars ₹249, 6–7 jars ₹349, 8–10 jars ₹449. More jars than the last number is a quotation and cannot be checked out. Leave it blank to use the flat charge below instead.",
      },
      {
        key: "shipping.free_above",
        label: "Free shipping above (₹)",
        type: "number",
        hint: "Orders at or above this ship free, whatever the jar count. Leave it blank so the jar-count charges above always apply.",
      },
      {
        key: "shipping.flat_rate",
        label: "Flat shipping charge (₹)",
        type: "number",
        hint: "Only used when “Shipping by number of jars” is blank.",
      },
    ],
  },
  {
    title: "Cart limits",
    note: "The most a customer may buy in a single order.",
    fields: [
      { key: "cart.max_qty_per_product", label: "Max quantity per product", type: "number" },
      { key: "cart.max_qty_per_bundle", label: "Max quantity per gift box", type: "number" },
      {
        key: "cart.reservation_minutes",
        label: "Hold stock for (minutes)",
        type: "number",
        hint: "How long stock is held once a checkout begins.",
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
        hint: "Switch off to stop checkout. The site stays visible.",
      },
      {
        key: "analytics.enabled",
        label: "Track product analytics",
        type: "toggle",
        hint: "Switch off to stop counting views and cart adds.",
      },
    ],
  },
  {
    title: "Notifications",
    fields: [
      {
        key: "orders.alert_email",
        label: "Email every new order to",
        hint: "Each paid order is emailed here with the customer, phone, address and items. Separate addresses with commas: “you@example.com, param@example.com”. Leave it blank to send none. The customer’s own confirmation goes either way.",
      },
    ],
  },
  {
    title: "GST",
    note: "Details printed on the invoice. Confirm these with your CA before filling them in.",
    fields: [
      { key: "gst.seller_legal_name", label: "Legal entity name" },
      { key: "gst.seller_gstin", label: "GSTIN", hint: "15 characters. Left blank, it will not appear on the invoice." },
      { key: "gst.seller_address", label: "Registered address" },
      {
        key: "gst.seller_state_code",
        label: "Seller state code",
        hint: "23 = Madhya Pradesh. This decides whether CGST+SGST or IGST applies.",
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
      // Only changed keys are sent — posting the whole list on every save
      // fills the audit log with entries that mean nothing
      for (const key of changed) {
        await adminApi.setSetting(key, draft[key]);
      }

      setSettings({ ...settings, ...draft } as Record<string, string>);
      setSaved(`${changed.length} setting${changed.length === 1 ? "" : "s"} saved.`);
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
        subtitle="These take effect immediately — no deploy needed"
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
        <Card className="max-w-2xl">
          <LoadingRows rows={4} />
        </Card>
      ) : (
        <div className="flex max-w-2xl flex-col gap-5">
          {GROUPS.map((group) => (
            <Card key={group.title}>
              <CardHeader title={group.title} description={group.note} />

              {/* A divider between fields — with only a gap, the next label
                  read as part of the previous field's hint */}
              <div className="divide-y divide-[var(--ad-line)]">
                {group.fields
                  // Never show a key the backend does not have
                  .filter((f) => f.key in settings)
                  .map((field) => {
                    const dirty = draft[field.key] !== settings[field.key];

                    return (
                      <div key={field.key} className="px-5 py-4">
                        {field.type === "toggle" ? (
                          <label className="flex cursor-pointer items-start gap-3">
                            <input
                              type="checkbox"
                              checked={draft[field.key] === "true"}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  [field.key]: e.target.checked ? "true" : "false",
                                })
                              }
                              className="mt-0.5 size-4 accent-[var(--brand)]"
                            />
                            <span>
                              <span className="block text-[length:var(--ad-fs-base)] font-medium">
                                {field.label}
                              </span>
                              {field.hint && (
                                <span className="ad-meta mt-0.5 block text-[length:var(--ad-fs-sm)]">
                                  {field.hint}
                                </span>
                              )}
                            </span>
                          </label>
                        ) : (
                          <>
                            <label
                              htmlFor={field.key}
                              className="ad-label mb-1.5 flex items-center gap-2"
                            >
                              {field.label}
                              {/* A changed field has to be obvious — there is
                                  one Save button for the whole page */}
                              {dirty && (
                                <span className="rounded-full bg-brand-light px-1.5 py-px text-[length:var(--ad-fs-2xs)] font-medium normal-case tracking-normal text-ink">
                                  edited
                                </span>
                              )}
                            </label>
                            <input
                              id={field.key}
                              type={field.type === "number" ? "number" : "text"}
                              value={draft[field.key] ?? ""}
                              onChange={(e) => setDraft({ ...draft, [field.key]: e.target.value })}
                              className={cn(inputClass, dirty && "border-brand")}
                            />
                            {field.hint && (
                              <p className="ad-meta mt-1.5 text-[length:var(--ad-fs-sm)]">
                                {field.hint}
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
