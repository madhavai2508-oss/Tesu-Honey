/**
 * ─────────────────────────────────────────────────────────────
 *  LEAD ROUTING — CONFIGURABLE, NOT HARD-CODED
 * ─────────────────────────────────────────────────────────────
 *  The blueprint is specific about this: "Create configurable
 *  lead-routing rules instead of hard-coding one quantity threshold.
 *  Trigger based on quantity, value, complexity or important
 *  relationship—not quantity alone."
 *
 *  So routing is a list of rules evaluated in order, and the rules are
 *  data. Changing who gets offered a consultation is an edit to
 *  `RULES` — not a hunt through component code.
 *
 *  Route A  strategic / custom  → planning consultation offered
 *  Route B  standard / smaller  → WhatsApp or standard gift packs
 * ─────────────────────────────────────────────────────────────
 */

import type { LeadDraft } from "./lead-types";

export type Route = "A" | "B";

export type RoutingRule = {
  /** Appears in the stored lead so a routing decision can be explained later. */
  id: string;
  route: Route;
  matches: (lead: LeadDraft) => boolean;
};

/** Quantity bands that count as large on their own. */
const LARGE_QUANTITY = new Set(["101-250", "251-500", "500+"]);

/** Recipient groups where the relationship itself makes it strategic. */
const STRATEGIC_RECIPIENTS = new Set(["key-clients", "leadership", "partners"]);

/** Requirements that make an enquiry complex regardless of quantity. */
const COMPLEX_REQUIREMENTS = new Set(["branding", "tiers", "multi-address", "sample"]);

/**
 * Evaluated top to bottom; the first match wins. Route A rules come
 * first because the cost of the two mistakes is not symmetrical —
 * sending a strategic buyer to WhatsApp loses the account, while
 * offering a consultation to a smaller enquiry costs twenty minutes.
 */
export const RULES: RoutingRule[] = [
  {
    id: "large-quantity",
    route: "A",
    matches: (l) => LARGE_QUANTITY.has(l.quantity),
  },
  {
    id: "strategic-relationship",
    route: "A",
    matches: (l) => l.recipients.some((r) => STRATEGIC_RECIPIENTS.has(r)),
  },
  {
    id: "complex-requirement",
    /* Two or more, not one. A single "sample required" on a 25-gift
       enquiry is not a strategic account; branding AND tiered gifts
       AND multiple addresses is a campaign. */
    route: "A",
    matches: (l) => l.requirements.filter((r) => COMPLEX_REQUIREMENTS.has(r)).length >= 2,
  },
  {
    id: "asked-for-help",
    /* Someone who says they cannot decide is exactly who the
       consultation exists for, whatever their quantity. */
    route: "A",
    matches: (l) => l.requirements.includes("help") || l.budget === "guidance",
  },
  {
    id: "format-help-entry",
    /* Opened the form from "Help Me Choose the Right Format". */
    route: "A",
    matches: (l) => l.source === "format_help",
  },
];

export type RoutingDecision = {
  route: Route;
  /** Which rule decided, or "default" when none matched. */
  ruleId: string;
};

export function decideRoute(lead: LeadDraft): RoutingDecision {
  const hit = RULES.find((r) => r.matches(lead));
  return hit ? { route: hit.route, ruleId: hit.id } : { route: "B", ruleId: "default" };
}

/**
 * A coarse tier stored alongside the route, so the sales team can sort
 * a day's leads without re-running the rules.
 */
export function leadTier(lead: LeadDraft): "strategic" | "standard" {
  return decideRoute(lead).route === "A" ? "strategic" : "standard";
}

/* ═══════════════ EXTERNAL ROUTES ═══════════════ */

/**
 * PLACEHOLDERS — the blueprint lists all three under "Digital inputs"
 * as still required, and forbids introducing a booking provider or
 * WhatsApp flow without confirmation.
 *
 * Each is read from an env var so wiring them up is configuration, not
 * a code change. While they are unset the UI shows the action as
 * pending rather than opening a broken link — a dead calendar button
 * on a submitted lead is worse than an honest "the team will call you".
 */
export const externalRoutes = {
  /** e.g. a Cal.com / Calendly / Google Appointments URL. */
  consultationCalendarUrl: process.env.NEXT_PUBLIC_GIFTING_CALENDAR_URL ?? "",
  /** WhatsApp business number in international form, digits only. */
  whatsappNumber: process.env.NEXT_PUBLIC_GIFTING_WHATSAPP ?? "",
  /** Privacy policy the consent checkbox links to. */
  privacyPolicyUrl: process.env.NEXT_PUBLIC_PRIVACY_POLICY_URL ?? "",
} as const;

export function whatsappLink(message: string): string | null {
  const n = externalRoutes.whatsappNumber.replace(/\D/g, "");
  if (!n) return null;
  return `https://wa.me/${n}?text=${encodeURIComponent(message)}`;
}
