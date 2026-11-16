"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Inbox } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The admin's small reusable pieces, kept in one place so every page looks
 * like the same product.
 *
 * The type and spacing tokens live in `src/app/admin/admin.css`, scoped to
 * `.dihat-admin`. Only structure lives here. The colours are the same
 * globals.css tokens as before — gold accent, white card, light grey canvas.
 */

/* ═══════════════════════════════════════════════════════════
   PAGE STRUCTURE
   ═══════════════════════════════════════════════════════════ */

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    /* A hairline underneath, separating the title from the content. With
       only a margin, the page's head and a long list read as one block. */
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ad-line)] pb-5">
      <div className="min-w-0">
        <h1 className="ad-title">{title}</h1>
        {subtitle && <p className="ad-meta mt-1.5">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn("ad-card", className)}>{children}</div>;
}

/** The top of a card — its name, a one-line explanation, an optional action. */
export function CardHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ad-line)] px-5 py-4">
      <div className="min-w-0">
        <h2 className="ad-h2">{title}</h2>
        {description && <p className="ad-meta mt-1">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** A form or filter row — search box, dropdown and button on one line. */
export function Toolbar({
  children,
  onSubmit,
}: {
  children: React.ReactNode;
  onSubmit?: (e: React.FormEvent) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="mb-5 flex flex-wrap items-center gap-2.5">
      {children}
    </form>
  );
}

/* ═══════════════════════════════════════════════════════════
   STATS
   ═══════════════════════════════════════════════════════════ */

export function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    /* Small uppercase label, large number. The two used to be nearly the
       same size (15.3px against 20.4px), so which figure belonged to what
       took a second look. */
    <Card className="px-5 py-4">
      <p className="ad-label">{label}</p>
      <p className="ad-num mt-2.5">{value}</p>
      {hint && <p className="ad-meta ad-faint mt-1.5 text-[length:var(--ad-fs-sm)]">{hint}</p>}
    </Card>
  );
}

/* ═══════════════════════════════════════════════════════════
   BADGES
   ═══════════════════════════════════════════════════════════ */

/**
 * A small label for a status or a stock state.
 *
 * A dot accompanies the colour. Meaning carried by colour alone fails
 * anyone with colour blindness — and "Paid" against "Cancelled" is the most
 * consequential distinction in this portal.
 */
export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "good" | "warn" | "bad";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-[3px] text-[length:var(--ad-fs-2xs)] font-medium leading-none",
        tone === "neutral" && "border-[var(--ad-line-strong)] bg-[var(--ad-hover)] text-[var(--ad-ink-muted)]",
        tone === "good" && "border-green-200 bg-green-50 text-green-800",
        tone === "warn" && "border-amber-200 bg-amber-50 text-amber-900",
        tone === "bad" && "border-red-200 bg-red-50 text-red-800",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          tone === "neutral" && "bg-[var(--ad-ink-faint)]",
          tone === "good" && "bg-green-600",
          tone === "warn" && "bg-amber-500",
          tone === "bad" && "bg-red-600",
        )}
      />
      {children}
    </span>
  );
}

/**
 * Colour by order status. Money received = green, something wrong = red,
 * something still to do = amber.
 */
export function statusTone(status: string): "neutral" | "good" | "warn" | "bad" {
  switch (status) {
    case "Delivered":
    case "Paid":
      return "good";
    case "PendingPayment":
    case "Processing":
    case "Packed":
    case "Shipped":
      return "warn";
    case "PaymentFailed":
    case "Cancelled":
    case "Returned":
    case "Refunded":
      return "bad";
    default:
      return "neutral";
  }
}

/* ═══════════════════════════════════════════════════════════
   VALUES
   ═══════════════════════════════════════════════════════════ */

/** ₹ with Indian grouping (1,20,000 — not 120,000). */
export function formatMoney(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function Money({ amount }: { amount: number }) {
  return <span className="tabular-nums">{formatMoney(amount)}</span>;
}

export function DateTime({ value }: { value: string | null }) {
  if (!value) return <span className="ad-faint">—</span>;

  // The admin sits in India, so IST — the UTC timestamp is converted here
  return (
    <span className="whitespace-nowrap tabular-nums">
      {new Date(value).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })}
    </span>
  );
}

/* ═══════════════════════════════════════════════════════════
   TABLE
   ═══════════════════════════════════════════════════════════ */

/**
 * The scrolling housing for a table.
 *
 * Each page passes its own `minWidth`, since the column count differs. On a
 * small screen the table scrolls within itself; the page never moves
 * sideways.
 */
export function TableScroll({
  children,
  minWidth = 760,
}: {
  children: React.ReactNode;
  minWidth?: number;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="ad-table" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   STATES
   ═══════════════════════════════════════════════════════════ */

/** The shape of the data before it arrives — not an empty box or a bare "Loading…". */
export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[var(--ad-line)]" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <div className="ad-skeleton h-3.5 w-1/4 rounded" />
          <div className="ad-skeleton h-3.5 w-1/3 rounded" />
          <div className="ad-skeleton ml-auto h-3.5 w-16 rounded" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  message,
  hint,
}: {
  message: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col items-center px-5 py-14 text-center">
      <Inbox
        size={22}
        strokeWidth={1.5}
        aria-hidden="true"
        className="mb-3 text-[var(--ad-ink-faint)]"
      />
      <p className="text-[length:var(--ad-fs-base)] font-medium">{message}</p>
      {hint && <p className="ad-meta mt-1.5 max-w-sm">{hint}</p>}
    </div>
  );
}

/* Errors and successes share one shape — only the colour and icon change.
   The icon is there so the outcome reads without depending on red against
   green. */
function Note({
  message,
  tone,
}: {
  message: string;
  tone: "error" | "success";
}) {
  const Icon = tone === "error" ? AlertCircle : CheckCircle2;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "mb-5 flex items-start gap-2.5 rounded-[var(--ad-radius-sm)] border px-4 py-3 text-[length:var(--ad-fs-md)]",
        tone === "error" && "border-red-200 bg-red-50 text-red-900",
        tone === "success" && "border-green-200 bg-green-50 text-green-900",
      )}
    >
      <Icon size={16} strokeWidth={2} aria-hidden="true" className="mt-px shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return <Note message={message} tone="error" />;
}

export function SuccessNote({ message }: { message: string | null }) {
  if (!message) return null;
  return <Note message={message} tone="success" />;
}

/* ═══════════════════════════════════════════════════════════
   FORM BITS
   ═══════════════════════════════════════════════════════════ */

/**
 * Har input ki ek hi shakl.
 *
 * This class used to be copy-pasted onto every page and had slowly drifted
 * apart (`px-4 py-2.5` here, `px-3 py-2.5` there). Holding it in one place
 * also keeps the height constant — 40px, the same as a button.
 */
export const inputClass =
  "h-10 w-full rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] px-3 text-[length:var(--ad-fs-md)] outline-none transition-colors duration-150 placeholder:text-[var(--ad-ink-faint)] focus:border-brand";

export function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      {/* The label stays visible — a placeholder-only label vanishes the
          moment typing starts and the field's purpose is forgotten */}
      <label htmlFor={htmlFor} className="ad-label mb-1.5 block">
        {label}
      </label>
      {children}
      {hint && <p className="ad-meta mt-1.5 text-[length:var(--ad-fs-sm)]">{hint}</p>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   PAGINATION
   ═══════════════════════════════════════════════════════════ */

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  const btn =
    "h-9 rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] bg-[var(--ad-surface)] px-3 text-[length:var(--ad-fs-md)] transition-colors duration-150 hover:bg-[var(--ad-hover)] disabled:pointer-events-none disabled:opacity-40";

  return (
    <div className="mt-5 flex items-center justify-between gap-3">
      <p className="ad-meta">
        Page <span className="tabular-nums font-medium text-[var(--ad-ink)]">{page}</span> of{" "}
        <span className="tabular-nums">{totalPages}</span>
      </p>

      <div className="flex gap-2">
        <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} className={btn}>
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
          className={btn}
        >
          Next
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   CONFIRMATION
   ═══════════════════════════════════════════════════════════ */

/**
 * Asks before something that cannot be taken back, and collects the reason in
 * the same breath.
 *
 * This replaced `window.confirm` followed by `window.prompt`. Two stacked
 * browser dialogs are easy to dismiss on reflex — the first one trains you to
 * click through, and the second arrives after the decision has already been
 * made. Here the consequence and the reason box are on screen together, so the
 * reason is written while the decision is still being taken, and Confirm stays
 * disabled until it has been.
 *
 * Escape and the backdrop both cancel, because the safe way out should be the
 * easy one. Focus lands in the reason box on open and returns to the page
 * afterwards.
 */
type ConfirmProps = {
  title: string;
  body?: string;
  confirmLabel?: string;
  tone?: "danger" | "normal";
  /** Set to require a reason before the action can go ahead. */
  reasonLabel?: string;
  /**
   * Set to make the operator type this exact string first.
   *
   * Reserved for things that cannot be taken back and that a stray click could
   * otherwise cause. Typing the order number means the confirmation is about
   * THIS order rather than whichever row the pointer happened to be over.
   */
  confirmPhrase?: string;
  onConfirm: (reason?: string) => void;
  onCancel: () => void;
};

/**
 * The gate. Rendering nothing while closed means the panel below MOUNTS on each
 * open, so its reason box starts empty on its own — no effect reaching back in
 * to clear it, and no stale text from the last order carried onto this one.
 */
export function ConfirmDialog({ open, ...props }: ConfirmProps & { open: boolean }) {
  if (!open) return null;
  return <ConfirmPanel {...props} />;
}

function ConfirmPanel({
  title,
  body,
  confirmLabel = "Confirm",
  tone = "danger",
  reasonLabel,
  confirmPhrase,
  onConfirm,
  onCancel,
}: ConfirmProps) {
  const [reason, setReason] = useState("");
  const [typed, setTyped] = useState("");
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    field.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onCancel]);

  const phraseOk =
    confirmPhrase === undefined ||
    typed.trim().toLowerCase() === confirmPhrase.toLowerCase();

  const blocked = (reasonLabel !== undefined && reason.trim() === "") || !phraseOk;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* The scrim is a button so a click anywhere outside cancels, and so it is
          reachable without a mouse. */}
      <button
        type="button"
        aria-label="Cancel"
        onClick={onCancel}
        className="absolute inset-0 cursor-default bg-black/25"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="ad-card relative w-full max-w-[26rem] px-5 py-5"
      >
        <h2 id="confirm-title" className="ad-h2">
          {title}
        </h2>

        {body && <p className="ad-meta mt-2">{body}</p>}

        {confirmPhrase !== undefined && (
          <div className="mt-4">
            <label htmlFor="confirm-phrase" className="ad-label mb-1.5 block">
              Type <span className="font-semibold text-[var(--ad-ink)]">{confirmPhrase}</span> to confirm
            </label>
            <input
              id="confirm-phrase"
              ref={field}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className={`${inputClass} tabular-nums`}
            />
          </div>
        )}

        {reasonLabel !== undefined && (
          <div className="mt-4">
            <label htmlFor="confirm-reason" className="ad-label mb-1.5 block">
              {reasonLabel}
            </label>
            <input
              id="confirm-reason"
              ref={confirmPhrase === undefined ? field : undefined}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !blocked) onConfirm(reason.trim());
              }}
              className={inputClass}
            />
            <p className="ad-meta mt-1.5 text-[length:var(--ad-fs-sm)]">
              Kept on the order, where a credit note or a dispute can find it.
            </p>
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-[var(--ad-radius-sm)] border border-[var(--ad-line-strong)] px-4 text-[length:var(--ad-fs-md)] transition-colors duration-150 hover:bg-[var(--ad-hover)]"
          >
            Keep as is
          </button>

          <button
            type="button"
            disabled={blocked}
            onClick={() => onConfirm(reasonLabel === undefined ? undefined : reason.trim())}
            className={cn(
              "h-10 rounded-[var(--ad-radius-sm)] px-4 text-[length:var(--ad-fs-md)] font-medium transition-opacity duration-150 disabled:opacity-40",
              tone === "danger"
                ? "bg-destructive text-white"
                : "bg-brand text-[var(--ad-surface)]",
            )}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
