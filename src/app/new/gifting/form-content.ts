/**
 * ─────────────────────────────────────────────────────────────
 *  REQUIREMENT FORM — QUESTIONS, OPTIONS AND ROUTING COPY
 * ─────────────────────────────────────────────────────────────
 *  Transcribed from the blueprint's "Requirement Form Blueprint" and
 *  "Post-Submission Routing" sections.
 *
 *  THE FORM PRINCIPLE, IN ONE LINE: the CTA must not open a calendar.
 *  It captures the requirement first, and only then routes the person.
 *  Every primary CTA on the page opens THIS form — there is no second
 *  path, because a second path is a second place for a lead to vanish.
 * ─────────────────────────────────────────────────────────────
 */

import type { Headline } from "./gifting-content";

export type OptionId = string;

/* ═══════════════ STEP 0 — THE GIFT BOX ═══════════════ */

/**
 * The first question, added at the owner's request: which of the fifteen
 * gift boxes this request is for. One box per request; a second box is a
 * second request, with the contact details carried over.
 */
export const giftStep = {
  heading: { lead: "Which gift box", accent: "are you planning?" } satisfies Headline,
  name: "Gift box",
  label: "Choose one box for this request.",
  hint: "Planning more than one? Send this request first — then plan the next box, and your details are filled in.",
  allFour: "All four honeys",
  /** The builder: the question, as an action. */
  tapLabel: "Tap the honeys you want in this box.",
  empty: "Pick at least one honey",
  next: "Continue",
} as const;

/* ═══════════════ STEP 1 — REQUIREMENT SIZE ═══════════════ */

export const step1 = {
  progress: "Step 1 of 3",
  heading: { lead: "Let’s understand", accent: "your gifting plan." } satisfies Headline,
  /** A short name for the step, used in the recap on later steps. */
  name: "Your plan",
  quantity: {
    label: "Approximately how many gifts are you planning?",
    options: [
      { id: "25-50", label: "25–50" },
      { id: "51-100", label: "51–100" },
      { id: "101-250", label: "101–250" },
      { id: "251-500", label: "251–500" },
      { id: "500+", label: "500+" },
      { id: "undecided", label: "Not decided yet" },
    ],
  },
  /**
   * BUDGET BANDS ARE NOT PUBLISHED YET.
   *
   * The blueprint is unambiguous: "Do not publish arbitrary bands
   * before Dihat's commercial range is confirmed." So the question is
   * asked — it is a required field on the lead record — but the only
   * answers offered are the two that carry no price information.
   * Once costing is approved, add the bands to `options` and nothing
   * else in the form changes.
   */
  budget: {
    label: "What is your approximate budget per gift?",
    options: [
      { id: "guidance", label: "Need guidance" },
      { id: "undecided", label: "Not decided yet" },
    ],
  },
  date: {
    label: "When should the gifts be delivered?",
    dateLabel: "Preferred delivery date",
    undecidedLabel: "Not decided yet",
  },
  next: "Continue",
} as const;

/* ═══════════════ STEP 2 — EXPERIENCE REQUIREMENTS ═══════════════ */

export const step2 = {
  progress: "Step 2 of 3",
  heading: { lead: "What should your gifting", accent: "experience include?" } satisfies Headline,
  name: "The experience",
  recipients: {
    /* The blueprint names the field, not a question — so the field name
       is the label. The hint is the multi-select affordance only. */
    label: "Recipient groups",
    hint: "Select all that apply",
    options: [
      { id: "key-clients", label: "Key clients" },
      { id: "partners", label: "Partners / distributors" },
      { id: "leadership", label: "Leadership team" },
      { id: "employees", label: "Employees" },
      { id: "delegates", label: "Event delegates" },
      { id: "personal", label: "Personal business relationships" },
    ],
  },
  requirements: {
    label: "Requirements",
    hint: "Select all that apply",
    options: [
      { id: "branding", label: "Corporate branding" },
      { id: "message", label: "Personalized message" },
      { id: "tiers", label: "Different gift levels" },
      { id: "multi-address", label: "Multiple delivery addresses" },
      { id: "sample", label: "Sample required" },
      { id: "help", label: "Need help deciding" },
    ],
  },
  note: {
    label: "Anything specific we should understand?",
    optional: "Optional",
    placeholder: "",
  },
  next: "Continue",
  back: "Back",
} as const;

/* ═══════════════ STEP 3 — CONTACT ═══════════════ */

export const step3 = {
  progress: "Step 3 of 3",
  heading: { lead: "Where should we send", accent: "your recommendation?" } satisfies Headline,
  fields: {
    name: { label: "Full name", required: true },
    company: { label: "Company name", required: true },
    /** WhatsApp is the routing channel for Route B, so this is required. */
    phone: { label: "Mobile / WhatsApp number", required: true },
    /** "Work email — optional initially", per the blueprint. */
    email: { label: "Work email", required: false, optional: "Optional" },
    city: { label: "City", required: true },
  },
  /** NEVER pre-checked. The blueprint says so, and consent law agrees. */
  consent: {
    text: "I agree to be contacted regarding this corporate gifting requirement.",
    policyLabel: "View Privacy Policy",
    /* The URL is configuration, not copy — `NEXT_PUBLIC_PRIVACY_POLICY_URL`,
       read in `lead-routing.ts`. Still an open "digital input" in the
       blueprint; until it is set, the label renders without a link. */
  },
  submit: "Prepare My Gifting Plan",
  back: "Back",
} as const;

/* ═══════════════ VALIDATION MESSAGES ═══════════════ */

export const validation = {
  giftType: "Please choose a gift box.",
  quantity: "Please choose an approximate quantity.",
  budget: "Please choose an option.",
  date: "Please choose a date, or select “Not decided yet”.",
  recipients: "Please choose at least one recipient group.",
  name: "Please enter your name.",
  company: "Please enter your company name.",
  phone: "Please enter your 10-digit mobile number.",
  email: "Please enter a valid email address.",
  city: "Please choose your city from the list.",
  consent: "Please confirm you agree to be contacted.",
} as const;

/** The phone field says exactly what to fix. Keys match `mobileProblem` in lead-types.ts. */
export const phoneMessages = {
  empty: "Please enter your 10-digit mobile number.",
  short: "Please enter all 10 digits of your mobile number.",
  prefix: "Indian mobile numbers start with 6, 7, 8 or 9.",
  fake: "Please enter a real mobile number.",
} as const;

export const cityField = {
  placeholder: "Start typing, e.g. Indore",
  hint: "Can’t find it? Choose the nearest city.",
  noMatch: "No city by that name — try the nearest city.",
  /** Read to screen readers as the suggestions change. */
  results: (n: number) => (n === 1 ? "1 city found" : `${n} cities found`),
} as const;

/** Contact details kept on the device for 24 hours after a request. */
export const contactMemory = {
  remembered: "Filled in from your last request on this device.",
  clear: "Not you? Clear these details",
} as const;

/* ═══════════════ NETWORK AND ERROR STATES ═══════════════ */

export const states = {
  submitting: "Preparing your gifting plan…",
  networkErrorHeading: "We could not register your requirement.",
  networkErrorBody:
    "Your answers are saved on this page. Check your connection and try again.",
  retry: "Try again",
  /* The API allows a few submissions per connection in ten minutes. An
     office sharing one connection at an event can meet it. */
  rateLimitedHeading: "Too many attempts from this connection.",
  rateLimitedBody: "Your answers are saved on this page. Please wait a few minutes and try again.",
} as const;

/* ═══════════════ FORM CHROME ═══════════════ */

/** The small words around the questions. Not blueprint copy — labels. */
export const formChrome = {
  /** Under a quantity band, so "25–50" reads as gifts, not rupees. */
  gifts: "gifts",
  edit: "Edit",
  /** Budget answers are words ("Not decided yet"), so the recap names the question. */
  budgetPrefix: "Budget:",
  dateUndecided: "Date not decided",
  phonePrefix: "+91",
  /** The hero's promise, repeated where the visitor commits. */
  reassurance: "No immediate purchase.",
  progress: (n: number, total: number) => `Step ${n} of ${total}`,
  closeLabel: "Close form",
  /** The short names on the step trail. */
  trail: ["Gift box", "Your plan", "Experience", "Details"],
  /** The rail beside the questions. */
  railTitle: "Your gift box",
  railEmpty: "Nothing chosen yet",
  quickDates: [
    { label: "In 2 weeks", days: 14 },
    { label: "In a month", days: 30 },
    { label: "In 2 months", days: 60 },
  ],
  summary: { gifts: "Gifts", delivery: "Delivery", for: "For", needs: "Includes" },
  /** An answer not given yet, in the rail. */
  summaryEmpty: "Not set yet",
  sealed: "Sealed and with the team",
  backLabel: "Back",
  /** Success screen. */
  reference: "Reference",
  recapTitle: "Your requirement",
  deliveryLabel: "Delivery",
  forLabel: "For",
  needsLabel: "Needs",
} as const;

/* ═══════════════ POST-SUBMISSION ROUTING ═══════════════ */

/**
 * Both routes share the success heading. What differs is the next
 * step: Route A offers a planning consultation, Route B offers the
 * faster channels.
 *
 * THE LEAD IS ALWAYS STORED BEFORE EITHER ROUTE OPENS. The blueprint
 * calls this out because the alternative — routing to WhatsApp or a
 * calendar first — makes every abandoned conversation invisible.
 */
export const routeA = {
  heading: { lead: "Your requirement", accent: "is registered." } satisfies Headline,
  body: "Based on your selections, a short planning conversation will help us prepare the right gifting direction.",
  meetingLabel: "Private 20-minute Gifting Planning Consultation",
  primary: "Choose a Consultation Time",
  secondary: "Let the Dihat team call me",
  /** Shown instead of the calendar when this number has already booked for two boxes today. */
  slotLimit: "You have already booked consultations for two gift boxes today, so we will call you about this one instead.",
} as const;

/** After any request: start the next gift box. */
export const planAnother = {
  button: "Plan another gift box",
  hint: "Your contact details stay filled in on this device for 24 hours.",
} as const;

export const routeB = {
  heading: { lead: "Your requirement", accent: "is registered." } satisfies Headline,
  body: "Our team will share the most suitable available Dihat formats and next steps.",
  primary: "Continue on WhatsApp",
  secondary: "Explore Standard Gift Packs",
  secondaryHref: "/shop#gift-packs",
} as const;

/** Shown after "Let the Dihat team call me" is chosen. */
export const callbackConfirmed = {
  heading: { lead: "The team", accent: "will call you." } satisfies Headline,
  body: "A member of the Dihat gifting team will reach you on the number you shared.",
} as const;
