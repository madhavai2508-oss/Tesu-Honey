import type { GiftingLeadEvent } from "@/lib/admin-api";

/**
 * Words for everything a gifting lead stores as an id.
 *
 * The API keeps the form's option ids ("25-50", "key-clients") so that
 * rewording a checkbox never rewrites old leads. The team should never have to
 * read one of those ids, though — every id shown in the portal goes through a
 * map here first. The labels are the ones the buyer saw on the form
 * (`GiftingLeadOptions` on the API is the source of truth).
 *
 * An id that is not in a map falls through as itself rather than as a blank: a
 * new option added on the form before this file catches up still shows
 * something the team can act on.
 */

/**
 * On the whole screen only while `NEXT_PUBLIC_ADMIN_GIFTING_LEADS=1`.
 *
 * Off by default, and deliberately not in any `.env` file: this folder ships
 * with the shop, and the screen must not appear on dihat.in until the API side
 * is live.
 */
export const GIFTING_LEADS_ENABLED = process.env.NEXT_PUBLIC_ADMIN_GIFTING_LEADS === "1";

type Labels = Record<string, string>;

export const QUANTITY_LABELS: Labels = {
  "25-50": "25–50",
  "51-100": "51–100",
  "101-250": "101–250",
  "251-500": "251–500",
  "500+": "500+",
  undecided: "Not decided yet",
};

export const BUDGET_LABELS: Labels = {
  guidance: "Need guidance",
  undecided: "Not decided yet",
};

export const RECIPIENT_LABELS: Labels = {
  "key-clients": "Key clients",
  partners: "Partners / distributors",
  leadership: "Leadership team",
  employees: "Employees",
  delegates: "Event delegates",
  personal: "Personal business relationships",
};

export const REQUIREMENT_LABELS: Labels = {
  branding: "Corporate branding",
  message: "Personalized message",
  tiers: "Different gift levels",
  "multi-address": "Multiple delivery addresses",
  sample: "Sample required",
  help: "Need help deciding",
};

/** Which button on the gifting page opened the form. */
export const SOURCE_LABELS: Labels = {
  hero: "Hero button",
  header: "Header button",
  sticky: "Sticky bar",
  solution: "Gifting experience",
  format_help: "Help me choose a format",
  customization: "Customization section",
  process: "How it works",
  final: "Closing call to action",
};

/** The routing rule that fired — the "why" behind Route A or B. */
export const ROUTE_RULE_LABELS: Labels = {
  "large-quantity": "More than 100 gifts",
  "strategic-relationship": "Gifts for key clients, partners or leadership",
  "complex-requirement": "Two or more custom requirements",
  "asked-for-help": "Asked for help deciding",
  "format-help-entry": "Opened from “Help me choose a format”",
  default: "Standard enquiry",
};

/** In pipeline order — the filter tabs and the status picker both use it. */
export const LEAD_STATUSES = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "qualified", label: "Qualified" },
  { value: "proposal_sent", label: "Proposal sent" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
  { value: "spam", label: "Spam" },
] as const;

export const STATUS_LABELS: Labels = Object.fromEntries(
  LEAD_STATUSES.map((s) => [s.value, s.label]),
);

export const CONSULTATION_LABELS: Labels = {
  not_offered: "Not offered",
  offered: "Consultation offered",
  booked: "Consultation booked",
  callback_requested: "Callback requested",
  // The number had already booked for two boxes that day, so no calendar was shown
  slot_limit: "Callback (2 bookings already today)",
};

/* ═══════════════════════════════════════════════════════════
   GIFT BOXES
   ═══════════════════════════════════════════════════════════ */

/** The four honeys, in the order the gifting page shows them. */
const HONEYS = [
  { slug: "tulsi", name: "Tulsi" },
  { slug: "acacia", name: "Acacia" },
  { slug: "multifloral", name: "Multifloral" },
  { slug: "barseem", name: "Barseem" },
] as const;

const BOX_SIZES = ["Single Gift", "Duo Gift", "Trio Gift", "Complete Collection"];

/**
 * Every gift box the shop sells — each combination of the four honeys, fifteen
 * in all — keyed the way the shop keys a bundle.
 *
 * Built the same way as `GiftingLeadOptions.GiftTypes` on the API rather than
 * typed out, so the two lists cannot drift apart by a typo:
 *
 *   key   = the slugs sorted alphabetically, hyphen-joined  ("acacia-tulsi")
 *   label = size · honeys in PAGE order                     ("Duo Gift · Tulsi + Acacia")
 *
 * Walking the honeys by a bitmask keeps them in page order for the label; only
 * the key is sorted.
 */
export const GIFT_TYPE_LABELS: Labels = (() => {
  const map: Labels = {};

  for (let mask = 1; mask < 1 << HONEYS.length; mask++) {
    const chosen = HONEYS.filter((_, i) => mask & (1 << i));
    const key = chosen.map((h) => h.slug).sort().join("-");
    map[key] = `${BOX_SIZES[chosen.length - 1]} · ${chosen.map((h) => h.name).join(" + ")}`;
  }

  return map;
})();

/**
 * A gift box as two parts, so a narrow cell can put the honeys on a line of
 * their own: { size: "Duo Gift", honeys: "Tulsi + Acacia" }.
 *
 * Null means the lead came in before the form asked for a gift box. An unknown
 * key comes back as itself, so a box added to the shop before this file catches
 * up still shows something.
 */
export function giftBox(key: string | null | undefined): { size: string; honeys: string } | null {
  if (!key) return null;
  const labelText = GIFT_TYPE_LABELS[key];
  if (!labelText) return { size: key, honeys: "" };

  const [size, honeys = ""] = labelText.split(" · ");
  return { size, honeys };
}

/** What the buyer tapped on the thank-you screen. */
const NEXT_STEP_LABELS: Labels = {
  consultation_start: "Opened the consultation booking",
  callback: "Asked for a callback",
  whatsapp: "Chose to talk on WhatsApp",
};

export function label(map: Labels, id: string | null | undefined): string {
  if (!id) return "—";
  return map[id] ?? id;
}

/** "key-clients,partners" → ["Key clients", "Partners / distributors"]. */
export function labelList(map: Labels, csv: string | null | undefined): string[] {
  return (csv ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
    .map((id) => map[id] ?? id);
}

export function routeLabel(route: string, tier: string): string {
  const tierLabel = tier === "strategic" ? "Strategic" : tier === "standard" ? "Standard" : tier;
  return `${route} · ${tierLabel}`;
}

/* ═══════════════════════════════════════════════════════════
   TONES
   ═══════════════════════════════════════════════════════════ */

type Tone = "neutral" | "good" | "warn" | "bad";

/**
 * Amber means somebody owes the buyer a call. Neutral is a conversation in
 * progress, green is a win, red is a lead that ended — lost, or never real.
 */
export function leadStatusTone(status: string): Tone {
  switch (status) {
    case "new":
      return "warn";
    case "won":
      return "good";
    case "lost":
    case "spam":
      return "bad";
    default:
      return "neutral";
  }
}

/**
 * A booked meeting is settled; a callback request is a promise the team has
 * not kept yet, so it reads amber like a new lead. A buyer who hit the
 * two-bookings-a-day limit was told they would be called — the same promise.
 */
export function consultationTone(status: string): Tone {
  switch (status) {
    case "booked":
      return "good";
    case "callback_requested":
    case "slot_limit":
      return "warn";
    default:
      return "neutral";
  }
}

/* ═══════════════════════════════════════════════════════════
   TIME
   ═══════════════════════════════════════════════════════════ */

/**
 * The API's timestamps are UTC, and earlier builds sent them without a zone
 * ("2026-09-15T14:52:33"). `new Date()` reads a zoneless string as the
 * BROWSER's local time, which on an Indian phone shifts every lead five and a
 * half hours into the past. A `Z` is added when no zone is present; a string
 * that already carries one is left alone.
 */
export function parseUtc(value: string): Date {
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
  return new Date(hasZone ? value : `${value}Z`);
}

/** IST, always — the team is in India whatever the laptop's clock says. */
export function formatIst(
  value: string | null | undefined,
  { year = false, weekday = false }: { year?: boolean; weekday?: boolean } = {},
): string {
  if (!value) return "—";
  const date = parseUtc(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    ...(weekday && { weekday: "short" }),
    day: "2-digit",
    month: "short",
    ...(year && { year: "numeric" }),
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Just the clock — for the end of a meeting that starts on the same day. */
export function formatIstTime(value: string | null | undefined): string {
  if (!value) return "";
  const date = parseUtc(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * A delivery date is a calendar day, not a moment, so it is never converted
 * between zones — "2026-10-20" is the 20th for everyone.
 */
export function formatDeliveryDate(value: string | null | undefined): string {
  if (!value) return "Not decided yet";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;

  const [, y, m, d] = match;
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d))).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/* ═══════════════════════════════════════════════════════════
   CONTACT
   ═══════════════════════════════════════════════════════════ */

/** Stored as ten bare digits; the links need the country code. */
function digits(phone: string) {
  return phone.replace(/\D/g, "").slice(-10);
}

export const telHref = (phone: string) => `tel:+91${digits(phone)}`;
export const whatsappHref = (phone: string) => `https://wa.me/91${digits(phone)}`;

/** "9300060494" → "+91 93000 60494", the way a mobile number is read aloud. */
export function formatPhone(phone: string): string {
  const d = digits(phone);
  return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : phone;
}

/** Erased leads carry this in place of every personal field. */
export const ERASED = "[erased]";

/* ═══════════════════════════════════════════════════════════
   CAMPAIGN & CONSENT
   ═══════════════════════════════════════════════════════════ */

/** `{"utm_source":"linkedin"}` → [["utm_source", "linkedin"]]. Bad JSON shows nothing. */
export function campaignEntries(json: string | null | undefined): [string, string][] {
  if (!json) return [];
  try {
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== "object") return [];
    return Object.entries(parsed as Record<string, unknown>)
      .filter(([, v]) => v !== null && v !== undefined && String(v) !== "")
      .map(([k, v]) => [k, String(v)]);
  } catch {
    return [];
  }
}

/** "gifting-requirement-form:hero" → "Requirement form · Hero button". */
export function consentSourceLabel(value: string | null | undefined): string {
  if (!value) return "—";
  const [form, source] = value.split(":");
  const formLabel = form === "gifting-requirement-form" ? "Requirement form" : form;
  return source ? `${formLabel} · ${label(SOURCE_LABELS, source)}` : formLabel;
}

/* ═══════════════════════════════════════════════════════════
   TIMELINE
   ═══════════════════════════════════════════════════════════ */

/** Who made a change, in words: the buyer, the booking system, or a team member's email. */
export function actorLabel(changedBy: string): string {
  switch (changedBy) {
    case "visitor":
      return "Buyer";
    case "system":
      return "System";
    default:
      return changedBy;
  }
}

/**
 * One timeline row as a headline and an optional line underneath.
 *
 * Every value that is an id goes through its map. Unknown event types still
 * render — as their raw type and values — so nothing the API records is hidden.
 */
export function describeEvent(event: GiftingLeadEvent): { title: string; detail?: string } {
  const { eventType, fromValue, toValue, note } = event;

  switch (eventType) {
    case "created": {
      // Stored as toValue "Route A", note "rule: large-quantity"
      const rule = note?.startsWith("rule:") ? note.slice(5).trim() : null;
      return {
        title: toValue ? `Lead received · ${toValue}` : "Lead received",
        detail: rule ? label(ROUTE_RULE_LABELS, rule) : (note ?? undefined),
      };
    }

    case "next_step":
      // The action the buyer tapped is kept in `note`; the values are consultation statuses
      return {
        title: note ? label(NEXT_STEP_LABELS, note) : "Buyer chose a next step",
        detail:
          fromValue !== toValue && toValue
            ? `${label(CONSULTATION_LABELS, fromValue)} → ${label(CONSULTATION_LABELS, toValue)}`
            : undefined,
      };

    case "status":
      return {
        title:
          fromValue === toValue
            ? `Note added · ${label(STATUS_LABELS, toValue)}`
            : fromValue
              ? `${label(STATUS_LABELS, fromValue)} → ${label(STATUS_LABELS, toValue)}`
              : `Marked ${label(STATUS_LABELS, toValue)}`,
        detail: note ?? undefined,
      };

    case "assigned":
      return {
        title: toValue ? `Assigned to ${toValue}` : "Unassigned",
        detail: fromValue ? `Was ${fromValue}` : undefined,
      };

    case "notes":
      return { title: "Internal notes updated" };

    case "booking":
      return {
        title: "Consultation booked",
        detail: [toValue ? formatBookingValue(toValue) : null, note].filter(Boolean).join(" · ") || undefined,
      };

    case "booking_cancelled":
      return {
        title: "Consultation cancelled",
        detail: note ?? undefined,
      };

    case "erased":
      return { title: "Personal data erased", detail: note ?? undefined };

    default:
      return {
        title: eventType,
        detail: [fromValue, toValue].some(Boolean)
          ? `${fromValue ?? "—"} → ${toValue ?? "—"}${note ? ` · ${note}` : ""}`
          : (note ?? undefined),
      };
  }
}

/** A booking event may carry the meeting's start as a timestamp — show it in IST if so. */
function formatBookingValue(value: string): string {
  return /^\d{4}-\d{2}-\d{2}T/.test(value) ? formatIst(value, { weekday: true }) : value;
}
