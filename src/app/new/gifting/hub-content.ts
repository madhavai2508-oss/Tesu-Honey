/**
 * THE GIFTING HUB: every word on `/gifting`.
 *
 * `/gifting` used to be the corporate gifting page. It is now "Gifting": a front page with the
 * ways to give Dihat honey, and the corporate page is one of them (`/gifting/corporate`).
 *
 * To open an option, set `status: "live"` and give it an `href`. To hide one, delete it.
 * Nothing here promises a product or a price: a card marked "soon" only says it is coming.
 */

export type GiftingOption = {
  id: string;
  title: string;
  blurb: string;
  status: "live" | "soon";
  /** Where a live card goes. */
  href?: string;
  cta?: string;
  image: string;
  imageAlt: string;
};

export const hub = {
  eyebrow: "Dihat gifting",
  title: "Gifting",
  intro: "Honey from our own apiaries, packed in glass, for the people who matter to you.",
  optionsTitle: "Ways to give",
  optionsIntro: "Choose what you are giving for. More options open as they are ready.",
  closingTitle: "Not sure what to choose?",
  closingText: "Tell us who the gift is for and we will point you to the right one.",
};

/**
 * The tagline under the title. They rotate. When the visit carries `?occasion=diwali`
 * (or rakhi, newyear, wedding) that occasion's line is shown first, so a campaign link can
 * open the page speaking about its own moment.
 */
export const taglines = [
  "Send something that stays.",
  "Honey from our own apiaries, packed in glass.",
  "A gift that tastes of where it came from.",
  "For clients, for family, for every occasion.",
];

export const occasionLines: Record<string, string> = {
  diwali: "This Diwali, don’t just send another gift.",
  rakhi: "This Rakhi, send something sweeter than sweets.",
  newyear: "Start the year with something that stays.",
  wedding: "Thank every guest with something that stays.",
};

export const options: GiftingOption[] = [
  {
    id: "corporate",
    title: "Corporate gifting",
    blurb: "Honey gifts for clients, partners and teams, with your branding on the pack and one person to talk to.",
    status: "live",
    href: "/gifting/corporate",
    cta: "Plan a corporate gift",
    image: "/images/gifting/diwali/four-jars-cutout.webp",
    imageAlt: "Four Dihat honey jars: Tulsi, Multiflora, Berseem and Acacia",
  },
  {
    id: "gift-boxes",
    title: "Gift boxes",
    blurb: "Our honeys in a gift box, for family and friends.",
    status: "soon",
    image: "/images/gifting/diwali/tb.webp",
    imageAlt: "Two Dihat honey jars, Tulsi and Berseem",
  },
  {
    id: "festive",
    title: "Festive gifting",
    blurb: "Diwali, Rakhi, New Year: honey gifts for the season.",
    status: "soon",
    image: "/images/gifting/combos/acacia-barseem-multifloral-tulsi.webp",
    imageAlt: "A Dihat festive gift pack of four honeys, tied with a ribbon",
  },
  {
    id: "weddings",
    title: "Weddings and return gifts",
    blurb: "A small gift that stays with every guest.",
    status: "soon",
    image: "/images/gifting/diwali/tam.webp",
    imageAlt: "Three Dihat honey jars",
  },
];

export const trust = ["Own apiaries", "Four distinct honeys", "Packed in glass", "Gifting support"];

/**
 * "Plan a gift": the occasions in the pop-up. `corporate` goes straight into the corporate enquiry
 * form (it asks for quantity, company and recipient groups, so it only fits business gifts). Every
 * other occasion has no ordering flow yet, so the pop-up hands it to a person (WhatsApp, call or
 * email, with the occasion already written in the message). When a personal-gift flow exists,
 * give that occasion `route: "corporate"`-style handling here and nothing else needs to change.
 */
export type Occasion = {
  id: string;
  label: string;
  hint: string;
  route: "corporate" | "talk";
};

export const occasions: Occasion[] = [
  { id: "corporate", label: "Corporate gifting", hint: "Clients, partners and teams", route: "corporate" },
  { id: "birthday", label: "Birthday", hint: "For someone you love", route: "talk" },
  { id: "wedding", label: "Wedding and return gifts", hint: "A small gift for every guest", route: "talk" },
  { id: "anniversary", label: "Anniversary", hint: "Mark the years together", route: "talk" },
  { id: "festival", label: "Festival", hint: "Diwali, Rakhi, New Year", route: "talk" },
  { id: "thanks", label: "Thank you", hint: "A gesture of gratitude", route: "talk" },
  { id: "new-home", label: "New home", hint: "Housewarming", route: "talk" },
  { id: "other", label: "Something else", hint: "Tell us the occasion", route: "talk" },
];

