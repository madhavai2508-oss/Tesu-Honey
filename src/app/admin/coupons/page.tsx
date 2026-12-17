"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  Badge,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorNote,
  Field,
  formatMoney,
  inputClass,
  LoadingRows,
  PageHeader,
  SuccessNote,
  TableScroll,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import {
  adminApi,
  adminAuth,
  ApiError,
  type AdminCoupon,
  type SaveCoupon,
} from "@/lib/admin-api";

/* The API sends UTC without a "Z"; add it, or the browser reads it as local time. */
const asUtc = (s: string) => new Date(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : `${s}Z`);

/** ISO from the API -> the value a datetime-local input wants (local time, minutes). */
function toInput(s: string | null): string {
  if (!s) return "";
  const d = asUtc(s);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const fromInput = (v: string): string | null => (v ? new Date(v).toISOString() : null);

type Status = "Active" | "Scheduled" | "Expired" | "Used up" | "Off";

function statusOf(c: AdminCoupon): Status {
  const now = Date.now();
  if (!c.isActive) return "Off";
  if (c.startsAt && asUtc(c.startsAt).getTime() > now) return "Scheduled";
  if (c.endsAt && asUtc(c.endsAt).getTime() <= now) return "Expired";
  if (c.maxRedemptions !== null && c.redemptionCount >= c.maxRedemptions) return "Used up";
  return "Active";
}

const TONE: Record<Status, "good" | "warn" | "bad" | "neutral"> = {
  Active: "good",
  Scheduled: "warn",
  Expired: "bad",
  "Used up": "bad",
  Off: "neutral",
};

function offerText(c: AdminCoupon): string {
  if (c.discountType === "FreeShipping") return "Free shipping";
  if (c.discountType === "Flat") return `${formatMoney(c.discountValue)} off`;
  return `${c.discountValue}% off${c.maxDiscountAmount ? ` (max ${formatMoney(c.maxDiscountAmount)})` : ""}`;
}

const fmtDate = (s: string | null) =>
  s ? asUtc(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : null;

const BLANK: SaveCoupon = {
  code: "",
  description: "",
  discountType: "Percent",
  discountValue: 10,
  maxDiscountAmount: null,
  minOrderValue: 0,
  maxRedemptions: null,
  maxPerCustomer: 1,
  startsAt: null,
  endsAt: null,
  isActive: true,
  firstOrderOnly: false,
  isListed: false,
  oncePerPhone: false,
};

/**
 * The Coupons screen: make a code, set its rules, switch it on or off, see how often it was used.
 *
 * The rules run on the server only (CouponRules). This page never works out a discount; it just
 * edits the rules. A code and its type are fixed after it is created, so a code a customer already
 * holds keeps meaning what it meant. A coupon that was used is switched off, not deleted.
 */
export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<AdminCoupon[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [filter, setFilter] = useState<"All" | Status>("All");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<{ id: number | null; form: SaveCoupon } | null>(null);
  const [deleting, setDeleting] = useState<AdminCoupon | null>(null);

  const canManage = adminAuth.can("manage");

  const load = useCallback(() => {
    adminApi
      .coupons()
      .then((c) => {
        setCoupons(c);
        setError(null);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Could not load coupons."));
  }, []);

  useEffect(load, [load]);

  const shown = (coupons ?? []).filter(
    (c) =>
      (filter === "All" || statusOf(c) === filter) &&
      (!search || `${c.code} ${c.description ?? ""}`.toLowerCase().includes(search.toLowerCase())),
  );

  function toForm(c: AdminCoupon): SaveCoupon {
    return {
      code: c.code,
      description: c.description ?? "",
      discountType: c.discountType,
      discountValue: c.discountValue,
      maxDiscountAmount: c.maxDiscountAmount,
      minOrderValue: c.minOrderValue,
      maxRedemptions: c.maxRedemptions,
      maxPerCustomer: c.maxPerCustomer,
      startsAt: c.startsAt,
      endsAt: c.endsAt,
      isActive: c.isActive,
      firstOrderOnly: c.firstOrderOnly,
      isListed: c.isListed,
      // Missing while the API is one version behind this page
      oncePerPhone: c.oncePerPhone ?? false,
    };
  }

  async function toggle(c: AdminCoupon) {
    try {
      await adminApi.updateCoupon(c.couponId, { ...toForm(c), isActive: !c.isActive });
      setSaved(`${c.code} is now ${c.isActive ? "off" : "on"}.`);
      setError(null);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not change the coupon.");
    }
  }

  async function remove(c: AdminCoupon) {
    setDeleting(null);
    try {
      await adminApi.deleteCoupon(c.couponId);
      setSaved(`${c.code} deleted.`);
      setError(null);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not delete the coupon.");
    }
  }

  return (
    <>
      <PageHeader
        title="Coupons"
        subtitle="Codes that take money off an order. The shop checks every rule on the server."
        action={
          canManage && (
            <Button variant="brand" size="brand" onClick={() => setEditing({ id: null, form: BLANK })}>
              New coupon
            </Button>
          )
        }
      />

      <ErrorNote message={error} />
      <SuccessNote message={saved} />

      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by code or note"
          aria-label="Search coupons"
          className={`${inputClass} max-w-xs`}
        />
        <select
          aria-label="Filter by status"
          value={filter}
          onChange={(e) => setFilter(e.target.value as typeof filter)}
          className={`${inputClass} max-w-[11rem]`}
        >
          {["All", "Active", "Scheduled", "Expired", "Used up", "Off"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      <Card>
        {coupons === null ? (
          <LoadingRows />
        ) : shown.length === 0 ? (
          <EmptyState
            message={coupons.length === 0 ? "No coupons yet." : "No coupon matches."}
            hint={coupons.length === 0 ? "Press New coupon to make the first one." : undefined}
          />
        ) : (
          <TableScroll minWidth={980}>
            <thead>
              <tr>
                <th>Code</th>
                <th>Offer</th>
                <th>Rules</th>
                <th>Used</th>
                <th>Valid</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => {
                const status = statusOf(c);
                return (
                  <tr key={c.couponId}>
                    <td>
                      <p className="font-semibold tracking-wide">{c.code}</p>
                      {c.description && <p className="ad-meta">{c.description}</p>}
                    </td>
                    <td>{offerText(c)}</td>
                    <td className="ad-meta">
                      {[
                        c.minOrderValue > 0 ? `Min ${formatMoney(c.minOrderValue)}` : null,
                        c.firstOrderOnly ? "First order only" : null,
                        c.maxPerCustomer ? `${c.maxPerCustomer} per customer` : null,
                        c.oncePerPhone ? "Once per phone number" : null,
                        c.isListed ? "Shown at checkout" : "Hidden (typed only)",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </td>
                    <td className="tabular-nums">
                      {c.redemptionCount}
                      {c.maxRedemptions !== null ? ` / ${c.maxRedemptions}` : ""}
                    </td>
                    <td className="ad-meta">
                      {fmtDate(c.startsAt) ?? "Any time"} → {fmtDate(c.endsAt) ?? "no end"}
                    </td>
                    <td>
                      <Badge tone={TONE[status]}>{status}</Badge>
                    </td>
                    <td className="whitespace-nowrap text-right">
                      {canManage && (
                        <span className="inline-flex gap-1.5">
                          <Button variant="outline" size="sm" onClick={() => setEditing({ id: c.couponId, form: toForm(c) })}>
                            Edit
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => toggle(c)}>
                            {c.isActive ? "Switch off" : "Switch on"}
                          </Button>
                          {c.redemptionCount === 0 && (
                            <Button variant="destructive" size="sm" onClick={() => setDeleting(c)}>
                              Delete
                            </Button>
                          )}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableScroll>
        )}
      </Card>

      {editing && (
        <CouponDialog
          key={editing.id ?? "new"}
          id={editing.id}
          initial={editing.form}
          onClose={() => setEditing(null)}
          onSaved={(msg) => {
            setEditing(null);
            setSaved(msg);
            setError(null);
            load();
          }}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.code ?? ""}?`}
        body="This coupon was never used, so it can be removed. A used coupon is switched off instead."
        confirmLabel="Delete"
        onConfirm={() => deleting && remove(deleting)}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}

function CouponDialog({
  id,
  initial,
  onClose,
  onSaved,
}: {
  id: number | null;
  initial: SaveCoupon;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [f, setF] = useState<SaveCoupon>(initial);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const isNew = id === null;

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const set = <K extends keyof SaveCoupon>(k: K, v: SaveCoupon[K]) => setF((p) => ({ ...p, [k]: v }));
  const num = (v: string): number | null => (v.trim() === "" ? null : Number(v));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      const body: SaveCoupon = {
        ...f,
        code: f.code.trim().toUpperCase(),
        description: f.description?.trim() || null,
        discountValue: f.discountType === "FreeShipping" ? 0 : f.discountValue,
        maxDiscountAmount: f.discountType === "Percent" ? f.maxDiscountAmount : null,
      };
      if (isNew) await adminApi.createCoupon(body);
      else await adminApi.updateCoupon(id, body);
      onSaved(`${body.code} saved.`);
    } catch (err) {
      if (err instanceof ApiError) {
        const fields = err.fieldErrors ? Object.values(err.fieldErrors).flat().join(" ") : "";
        setProblem(fields || err.message);
      } else setProblem("Could not save the coupon.");
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-[var(--ad-radius)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] p-0 text-[var(--ad-ink)] backdrop:bg-black/40"
    >
      <form onSubmit={submit} className="grid gap-4 p-6">
        <h2 className="ad-h2">{isNew ? "New coupon" : `Edit ${initial.code}`}</h2>
        <ErrorNote message={problem} />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code" htmlFor="cp-code" hint={isNew ? "Letters, digits, - or _. Cannot be changed later." : "A code cannot be changed."}>
            <input id="cp-code" required disabled={!isNew} value={f.code} onChange={(e) => set("code", e.target.value.toUpperCase())} className={inputClass} placeholder="WELCOME100" />
          </Field>
          <Field label="Type" htmlFor="cp-type" hint={isNew ? undefined : "Fixed once created."}>
            <select id="cp-type" disabled={!isNew} value={f.discountType} onChange={(e) => set("discountType", e.target.value as SaveCoupon["discountType"])} className={inputClass}>
              <option value="Percent">Percentage off</option>
              <option value="Flat">Fixed amount off</option>
              <option value="FreeShipping">Free shipping</option>
            </select>
          </Field>
        </div>

        <Field label="Note shown to the shopper" htmlFor="cp-desc">
          <input id="cp-desc" value={f.description ?? ""} onChange={(e) => set("description", e.target.value)} className={inputClass} maxLength={300} placeholder="10% off your first order" />
        </Field>

        {f.discountType !== "FreeShipping" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={f.discountType === "Percent" ? "Percent off" : "Rupees off"} htmlFor="cp-val">
              <input id="cp-val" required type="number" min={0} step="0.01" value={f.discountValue} onChange={(e) => set("discountValue", Number(e.target.value))} className={inputClass} />
            </Field>
            {f.discountType === "Percent" && (
              <Field label="Highest discount (₹)" htmlFor="cp-max" hint="Empty = no cap">
                <input id="cp-max" type="number" min={0} step="0.01" value={f.maxDiscountAmount ?? ""} onChange={(e) => set("maxDiscountAmount", num(e.target.value))} className={inputClass} />
              </Field>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Minimum order (₹)" htmlFor="cp-min">
            <input id="cp-min" type="number" min={0} step="0.01" value={f.minOrderValue} onChange={(e) => set("minOrderValue", Number(e.target.value))} className={inputClass} />
          </Field>
          <Field label="Total uses" htmlFor="cp-total" hint="Empty = unlimited">
            <input id="cp-total" type="number" min={1} value={f.maxRedemptions ?? ""} onChange={(e) => set("maxRedemptions", num(e.target.value))} className={inputClass} />
          </Field>
          <Field label="Uses per customer" htmlFor="cp-per" hint="Empty = unlimited">
            <input id="cp-per" type="number" min={1} value={f.maxPerCustomer ?? ""} onChange={(e) => set("maxPerCustomer", num(e.target.value))} className={inputClass} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Starts" htmlFor="cp-from" hint="Empty = already started">
            <input id="cp-from" type="datetime-local" value={toInput(f.startsAt)} onChange={(e) => set("startsAt", fromInput(e.target.value))} className={inputClass} />
          </Field>
          <Field label="Ends" htmlFor="cp-to" hint="Empty = never ends">
            <input id="cp-to" type="datetime-local" value={toInput(f.endsAt)} onChange={(e) => set("endsAt", fromInput(e.target.value))} className={inputClass} />
          </Field>
        </div>

        <fieldset className="grid gap-2.5">
          <legend className="ad-label mb-1.5">Options</legend>
          {(
            [
              ["isActive", "On", "Switch a code off without deleting it."],
              ["firstOrderOnly", "First order only", "Only customers who have never ordered."],
              ["oncePerPhone", "Once per phone number", "Each phone number can use this code on one order only, even with a different email. Unpaid and cancelled orders do not count."],
              ["isListed", "Show at checkout", "Off = the code works only when typed in (good for private codes)."],
            ] as const
          ).map(([key, label, hint]) => (
            <label key={key} className="flex items-start gap-2.5">
              <input type="checkbox" checked={f[key]} onChange={(e) => set(key, e.target.checked)} className="mt-1 size-4" />
              <span>
                <span className="font-medium">{label}</span>
                <span className="ad-meta block">{hint}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <div className="flex justify-end gap-2.5 pt-1">
          <Button type="button" variant="outline" onClick={() => ref.current?.close()}>
            Cancel
          </Button>
          <Button type="submit" variant="brand" size="brand" disabled={busy}>
            {busy ? "Saving…" : "Save coupon"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
