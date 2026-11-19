/**
 * Footer ka saara text — ek jagah. Teen nav groups ek hi
 * `FooterNavGroup` component se bante hain, chaar baar markup
 * dohraya nahi jaata.
 */
export const footerBrand = {
  description: "Pure honey from the heartlands of India, made with care, by nature.",
  /* No Instagram / Facebook here: the old links were the bare homepages (instagram.com, facebook.com).
     Real profile URLs go in `socialProfiles` (seo.ts); the footer shows an icon for each one it finds. */
  email: "mailto:sales@dihat.in",
  emailLabel: "sales@dihat.in",
};

/** Who sells, as printed on the invoice (same values as the gst.seller_* settings in the database). */
export const legal = {
  seller: "Nectabee Farms LLP",
  fssai: "22226093000530",
};

/** Customer support aur gifting enquiry — dono ek hi number pe. */
export const contact = {
  label: "Customer support & enquiries",
  phone: "+91 92328 30133",
  tel: "tel:+919232830133",
  hours: "Office hours, Monday to Saturday",
  address: [
    "Plot No 50, behind C21 Mall,",
    "Commercial, Scheme 54 PU4,",
    "Indore, Madhya Pradesh 452010",
  ],
};

export const footerNav = [
  {
    title: "Shop",
    /* Href `/` se shuru — footer har page pe hai, aur cart se
       `#honeys` dabane pe kuch nahi hota (anchor usi page pe dhoonda
       jaata hai). `/#honeys` hamesha landing pe le jaata hai. */
    links: [
      { label: "Shop all honeys", href: "/shop" },
      { label: "Our honey", href: "/honey" },
      { label: "Tulsi honey", href: "/honey/tulsi" },
      { label: "Acacia honey", href: "/honey/acacia" },
      { label: "Multifloral honey", href: "/honey/multifloral" },
      { label: "Barseem honey", href: "/honey/barseem" },
      { label: "Gifting", href: "/gifting" },
    ],
  },
  {
    title: "Company",
    /* "our beekeepers" aur "journal" hata diye — nav ki tarah, un
       dono ka koi page ya section hai hi nahi tha. */
    links: [
      { label: "Our story", href: "/our-story" },
      { label: "Our inspiration", href: "/our-inspiration" },
      { label: "Blog", href: "/blog" },
      { label: "Contact us", href: "/contact" },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "FAQ", href: "/faq" },
      { label: "Shipping & returns", href: "/shipping-returns" },
      { label: "Terms & conditions", href: "/terms" },
      { label: "Privacy policy", href: "/privacy" },
    ],
  },
] as const;

/** The year is read when the page is built, so it never goes stale. */
export const footerBottom = {
  copyright: () => `© ${new Date().getFullYear()} Dihat. All rights reserved.`,
};

/* "Crafted by nature. Shared with care." aur beehive ka artwork
   (`/images/art/footer-hive.webp`) dono yahan se HATA diye gaye.
   Footer ab sirf kaam ki cheezein rakhta hai — logo, teen nav group,
   social, aur copyright.

   Image ki file disk pe hai, delete nahi ki — agar kabhi kahin aur
   chahiye ho to maujood rahegi. */
