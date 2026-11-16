/**
 * ─────────────────────────────────────────────────────────────
 *  CONTACT DETAILS, REMEMBERED FOR 24 HOURS ON THIS DEVICE
 * ─────────────────────────────────────────────────────────────
 *  A buyer planning two gift boxes sends two requests. The second should
 *  not ask for their name, company, number, email and city again, so
 *  after a request is sent those five are kept in this browser for a
 *  day — and only those five: the answers about the gift start blank
 *  each time, and consent is never remembered, it is given per request.
 *
 *  After 24 hours they are deleted on the next visit. The contact step
 *  shows that it was pre-filled and offers to clear it, because a phone
 *  at an event stall can be passed to the next person.
 * ─────────────────────────────────────────────────────────────
 */

const KEY = "dihat.gifting.contact";
const DAY_MS = 24 * 60 * 60 * 1000;

export type SavedContact = {
  name: string;
  company: string;
  phone: string;
  email: string;
  city: string;
};

const FIELDS = ["name", "company", "phone", "email", "city"] as const;

export function loadContact(): SavedContact | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;

    const saved = JSON.parse(raw) as Partial<SavedContact> & { savedAt?: number };
    if (typeof saved.savedAt !== "number" || Date.now() - saved.savedAt > DAY_MS) {
      localStorage.removeItem(KEY);
      return null;
    }

    const contact = {} as SavedContact;
    for (const field of FIELDS) {
      const value = saved[field];
      contact[field] = typeof value === "string" ? value.slice(0, 160) : "";
    }
    return contact;
  } catch {
    /* Storage blocked or the value unreadable: start blank. */
    return null;
  }
}

/** Starts (or restarts) the 24 hours from now. */
export function saveContact(contact: SavedContact) {
  try {
    const value: Record<string, string | number> = { savedAt: Date.now() };
    for (const field of FIELDS) value[field] = contact[field];
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* Remembering is a convenience; a blocked store only means retyping. */
  }
}

export function forgetContact() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* Nothing to forget. */
  }
}
