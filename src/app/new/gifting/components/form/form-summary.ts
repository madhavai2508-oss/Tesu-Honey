import { formChrome, step1, step2 } from "../../form-content";
import type { LeadDraft } from "../../lead-types";
import { giftTypeById } from "../../gift-types";

/** "Duo Gift · Tulsi + Acacia" */
export const giftText = (d: LeadDraft) => giftTypeById(d.giftType)?.label ?? "";

/**
 * Turns answers back into the words the visitor chose, for the recap on
 * later steps and on the success screen. Ids never reach the screen.
 */

const labelOf = (options: readonly { id: string; label: string }[], id: string) =>
  options.find((o) => o.id === id)?.label ?? "";

/** "251–500 gifts", or "Not decided yet". */
export function quantityText(d: LeadDraft): string {
  const label = labelOf(step1.quantity.options, d.quantity);
  return d.quantity && d.quantity !== "undecided" ? `${label} ${formChrome.gifts}` : label;
}

/** "Budget: Need guidance". */
export function budgetText(d: LeadDraft): string {
  const label = labelOf(step1.budget.options, d.budget);
  return label ? `${formChrome.budgetPrefix} ${label.charAt(0).toLowerCase()}${label.slice(1)}` : "";
}

/** "25 Oct 2026". Parsed as a local date: `new Date("2026-10-25")` is UTC midnight, a day early west of it. */
export function dateText(d: LeadDraft): string {
  if (d.dateUndecided || !d.deliveryDate) return formChrome.dateUndecided;
  const [y, m, day] = d.deliveryDate.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(y, m - 1, day));
}

export const recipientsText = (d: LeadDraft) =>
  d.recipients.map((id) => labelOf(step2.recipients.options, id)).filter(Boolean).join(", ");

export const requirementsText = (d: LeadDraft) =>
  d.requirements.map((id) => labelOf(step2.requirements.options, id)).filter(Boolean).join(", ");

/** Today as yyyy-mm-dd on the visitor's own clock — the date picker's floor. */
export function todayLocal(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
