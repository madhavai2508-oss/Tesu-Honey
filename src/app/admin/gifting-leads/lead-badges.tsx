import { Badge } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

import {
  CONSULTATION_LABELS,
  consultationTone,
  giftBox,
  label,
  leadStatusTone,
  routeLabel,
  STATUS_LABELS,
} from "./lead-labels";

/**
 * The badges a gifting lead wears, shared by the inbox and the lead page so a
 * status reads the same in both places.
 */

export function LeadStatusBadge({ status }: { status: string }) {
  return <Badge tone={leadStatusTone(status)}>{label(STATUS_LABELS, status)}</Badge>;
}

export function ConsultationBadge({ status }: { status: string }) {
  return <Badge tone={consultationTone(status)}>{label(CONSULTATION_LABELS, status)}</Badge>;
}

/**
 * Route A · Strategic, or Route B · Standard.
 *
 * Not a status, so it stays out of the green/amber/red scale — those already
 * mean "done", "owed" and "ended" on this screen. A strategic lead wears the
 * portal's own gold instead, the same accent as the active nav item, faded to a
 * tint so it marks the row without shouting over the status beside it.
 */
export function RouteBadge({ route, tier }: { route: string; tier: string }) {
  const strategic = route === "A";

  return (
    <span
      title={strategic ? "Route A — a consultation is offered" : "Route B — standard follow-up on WhatsApp"}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-[3px] text-[length:var(--ad-fs-2xs)] font-medium leading-none",
        strategic
          ? "border-[color-mix(in_srgb,var(--brand)_40%,transparent)] bg-[color-mix(in_srgb,var(--brand-light)_22%,transparent)] text-[var(--brand-deep)]"
          : "border-[var(--ad-line-strong)] bg-[var(--ad-hover)] text-[var(--ad-ink-muted)]",
      )}
    >
      {routeLabel(route, tier)}
    </span>
  );
}

/**
 * The gift box a request is for — "Duo Gift · Tulsi + Acacia".
 *
 * `stacked` puts the honeys on their own line under the size, for a table cell
 * that should not grow wide; `inline` keeps the whole name on one wrapping
 * line. Neither truncates: a cut-off "Trio Gift · Tulsi + Acacia + Mul…" hides
 * exactly the part that tells two boxes apart.
 */
export function GiftBoxLabel({
  giftType,
  layout = "inline",
  className,
}: {
  giftType: string | null | undefined;
  layout?: "inline" | "stacked";
  className?: string;
}) {
  const box = giftBox(giftType);

  // Leads from before the form asked for a gift box
  if (!box) return <span className={cn("ad-faint", className)}>Not asked</span>;

  if (layout === "stacked") {
    return (
      <span className={cn("block", className)}>
        <span className="block whitespace-nowrap">{box.size}</span>
        {box.honeys && (
          <span className="ad-meta block text-[length:var(--ad-fs-sm)]">{box.honeys}</span>
        )}
      </span>
    );
  }

  return (
    <span className={className}>
      {box.size}
      {box.honeys && <span className="ad-meta"> · {box.honeys}</span>}
    </span>
  );
}

/**
 * Marks a lead whose personal details were wiped. Neutral on purpose: it is a
 * finished, deliberate act, not a problem.
 */
export function ErasedBadge() {
  return <Badge tone="neutral">Personal data erased</Badge>;
}
