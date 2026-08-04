"use client";

import { cn } from "@/lib/utils";

/** Admin ke chhote reusable tukde — ek jagah, taaki har page ek jaisa dikhe. */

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
    <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-h3">{title}</h1>
        {subtitle && <p className="mt-1 text-body-sm opacity-60">{subtitle}</p>}
      </div>
      {action}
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
  return (
    <div className={cn("rounded-[6.8px] border border-black/10 bg-paper", className)}>
      {children}
    </div>
  );
}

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
    <Card className="p-5">
      <p className="text-body-sm opacity-60">{label}</p>
      <p className="mt-2 text-h4 tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-body-sm opacity-50">{hint}</p>}
    </Card>
  );
}

/** Status ya stock ka chhota rang wala label */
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
        "inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-body-sm leading-none",
        tone === "neutral" && "bg-black/8 text-ink/70",
        tone === "good" && "bg-green-100 text-green-900",
        tone === "warn" && "bg-amber-100 text-amber-900",
        tone === "bad" && "bg-red-100 text-red-900",
      )}
    >
      {children}
    </span>
  );
}

/**
 * Order status ka rang. Paisa aa gaya = hara, gadbad = laal,
 * kuch karna baaki = amber.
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

export function Money({ amount }: { amount: number }) {
  return (
    <span className="tabular-nums">
      {new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
      }).format(amount)}
    </span>
  );
}

export function DateTime({ value }: { value: string | null }) {
  if (!value) return <span className="opacity-40">—</span>;

  // Admin India mein hai, isliye IST — UTC timestamp ko yahan convert karte hain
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

export function EmptyState({ message }: { message: string }) {
  return <p className="px-5 py-10 text-center text-body-sm opacity-50">{message}</p>;
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="mb-6 rounded-[6.8px] border border-destructive/30 bg-red-50 px-5 py-3">
      <p className="text-body-sm text-destructive">{message}</p>
    </div>
  );
}

export function SuccessNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="mb-6 rounded-[6.8px] border border-green-300 bg-green-50 px-5 py-3">
      <p className="text-body-sm text-green-900">{message}</p>
    </div>
  );
}
