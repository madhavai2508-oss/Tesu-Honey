"use client";

/**
 * ─────────────────────────────────────────────────────────────
 *  ANALYTICS EVENT MAP
 * ─────────────────────────────────────────────────────────────
 *  The eleven events named in the blueprint's "Analytics and CRM
 *  Blueprint", and nothing else.
 *
 *  NO NEW ANALYTICS PLATFORM IS INTRODUCED. The blueprint forbids it
 *  without confirmation, so this pushes to `window.dataLayer` if the
 *  site ever has one and is otherwise inert. Wiring a real destination
 *  is one function body, here.
 *
 *  THE PRIVACY RULE IS ENFORCED, NOT DOCUMENTED.
 *
 *  "Never send phone, email or free-text form content to analytics
 *  platforms." A comment saying so would survive exactly until someone
 *  passes the whole lead object by accident — which is the easiest
 *  mistake to make and the hardest to notice, because nothing breaks.
 *  So `emit` strips those keys on the way out and the payload type
 *  only admits primitives. A leak has to get past both.
 * ─────────────────────────────────────────────────────────────
 */

export type GiftingEvent =
  | "corporate_hero_cta_click"
  | "gifting_format_select"
  | "honey_variant_view"
  | "form_start"
  | "form_step_complete"
  | "lead_submit"
  | "consultation_start"
  | "consultation_booked"
  | "advisor_callback_select"
  | "whatsapp_continue"
  | "standard_gifts_click";

type Payload = Record<string, string | number | boolean | undefined>;

/**
 * Keys that must never leave the page, whatever they are attached to.
 * Matched case-insensitively and by substring, so `workEmail` and
 * `customer_phone` are caught along with `email` and `phone`.
 */
const FORBIDDEN = ["phone", "mobile", "whatsapp", "email", "note", "name", "city"];

function scrub(payload: Payload): Payload {
  const safe: Payload = {};
  for (const [key, value] of Object.entries(payload)) {
    const k = key.toLowerCase();
    if (FORBIDDEN.some((f) => k.includes(f))) continue;
    safe[key] = value;
  }
  return safe;
}

type DataLayerWindow = Window & { dataLayer?: unknown[] };

export function emit(event: GiftingEvent, payload: Payload = {}): void {
  if (typeof window === "undefined") return;

  const body = { event, ...scrub(payload) };

  try {
    const dl = (window as DataLayerWindow).dataLayer;
    if (Array.isArray(dl)) dl.push(body);
  } catch {
    /* Analytics never interrupts the visitor. Same rule as `lib/track.ts`. */
  }
}
