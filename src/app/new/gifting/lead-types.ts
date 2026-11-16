/**
 * ─────────────────────────────────────────────────────────────
 *  LEAD RECORD — SHARED BY THE FORM AND THE API ROUTE
 * ─────────────────────────────────────────────────────────────
 *  Field list transcribed from the blueprint's "Lead record" section.
 *  Both halves import this file, so the browser cannot send a shape
 *  the server does not expect.
 * ─────────────────────────────────────────────────────────────
 */

/** Where on the page the form was opened from — stored, and used for routing. */
export type LeadSource =
  | "hero"
  | "header"
  | "sticky"
  | "solution"
  | "format_help"
  | "customization"
  | "process"
  | "final";

/**
 * What the browser collects. Deliberately NOT the stored record —
 * the server adds the campaign source, timestamps and routing
 * decision itself, because none of those should be client-controlled.
 */
export type LeadDraft = {
  /* Gift box — a shop bundle key, see gift-types.ts */
  giftType: string;

  /* Step 1 */
  quantity: string;
  budget: string;
  /** ISO date, or "" when "Not decided yet" is chosen. */
  deliveryDate: string;
  dateUndecided: boolean;

  /* Step 2 */
  recipients: string[];
  requirements: string[];
  note: string;

  /* Step 3 */
  name: string;
  company: string;
  phone: string;
  email: string;
  city: string;
  consent: boolean;

  /* Context */
  source: LeadSource;
  /** utm_* and event parameters carried through from the QR landing. */
  campaign: Record<string, string>;
};

/** What actually gets written to storage. */
export type StoredLead = LeadDraft & {
  id: string;
  /** Consent timestamp AND source — the blueprint asks for both. */
  consentAt: string;
  consentSource: string;
  receivedAt: string;
  route: "A" | "B";
  routeRuleId: string;
  tier: "strategic" | "standard";
  /** Filled in by the team later; present from the start so the shape is stable. */
  assignedAdvisor: string | null;
  consultationStatus: "not_offered" | "offered" | "booked" | "callback_requested";
};

/**
 * Indian mobile number → its 10 digits, with any +91 / 91 / 0 prefix and
 * spacing removed.
 *
 * Shared by the form and the API route so the two cannot disagree: a
 * visitor who types "+91 98765 43210" must be accepted on both sides,
 * not validated in the browser and then rejected by the server.
 */
export function normaliseIndianMobile(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

export type MobileProblem = "empty" | "short" | "prefix" | "fake";

/**
 * What is wrong with a mobile number, or null when nothing is.
 *
 *   empty   nothing typed
 *   short   fewer (or more) than 10 digits
 *   prefix  Indian mobiles start 6, 7, 8 or 9 — anything else is a landline or a typo
 *   fake    one digit repeated, "9999999999" — typed to get past the field
 *
 * One answer per number, in that order, so the form can say exactly what
 * to fix instead of a single generic message.
 */
export function mobileProblem(raw: string): MobileProblem | null {
  const digits = normaliseIndianMobile(raw);
  if (!digits) return "empty";
  if (digits.length !== 10) return "short";
  if (!/^[6-9]/.test(digits)) return "prefix";
  if (/^(\d)\1{9}$/.test(digits)) return "fake";
  return null;
}

export const isValidIndianMobile = (raw: string) => mobileProblem(raw) === null;

/**
 * What the phone field keeps as the visitor types or pastes: digits only,
 * at most ten, with a pasted "+91 " or leading "0" removed first — so
 * "+91 93000 60494" and "093000 60494" both become "9300060494".
 */
export function mobileInput(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length > 10 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

export const EMPTY_DRAFT: LeadDraft = {
  giftType: "",
  quantity: "",
  budget: "",
  deliveryDate: "",
  dateUndecided: false,
  recipients: [],
  requirements: [],
  note: "",
  name: "",
  company: "",
  phone: "",
  email: "",
  city: "",
  consent: false,
  source: "hero",
  campaign: {},
};
