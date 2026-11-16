import type { CheckoutFormConfig } from "@/lib/api";

/**
 * ─────────────────────────────────────────────────────────────
 *  CHECKOUT FORM — ek hi jagah poora state aur uske niyam
 * ─────────────────────────────────────────────────────────────
 *  Form ka data ek hi object mein rehta hai; koi doosra "checkout ka
 *  apna cart" nahi banaya — saamaan wahi `useCart` wala hai.
 *
 *  ZAROORI: neeche `toCustomer()` dekho. Backend ka `/api/checkout`
 *  ek hi `name` aur ek hi `address` leta hai, jabki ye form (reference
 *  ke hisaab se) naam do hisson mein aur pata paanch hisson mein
 *  maangta hai. Jodne ka kaam wahi function karta hai, taaki poora
 *  form aage ek hi shakal mein jaaye.
 */

export type ShippingMethod = "standard" | "express";
export type PaymentMethod = "upi" | "card" | "netbanking" | "cod";

export type CheckoutForm = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  whatsappUpdates: boolean;
  /** Kaarobari kharid ka GSTIN. Khaali chhodna bilkul theek hai. */
  gstin: string;

  country: string;
  pincode: string;
  address1: string;
  address2: string;
  city: string;
  stateCode: string;
  landmark: string;
  deliveryInstructions: string;

  shippingMethod: ShippingMethod;
  paymentMethod: PaymentMethod;
  promoCode: string;
};

export const emptyForm: CheckoutForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  whatsappUpdates: false,
  gstin: "",

  // Dukaan abhi sirf Bharat mein bhejti hai — dropdown mein bhi yahi ek hai
  country: "IN",
  pincode: "",
  address1: "",
  address2: "",
  city: "",
  stateCode: "",
  landmark: "",
  deliveryInstructions: "",

  shippingMethod: "standard",
  paymentMethod: "upi",
  promoCode: "",
};

export type FormErrors = Partial<Record<keyof CheckoutForm, string>>;

/**
 * Client-side check — sirf turant jawab dene ke liye.
 * ASLI validation server pe hai (ise koi bhi bypass kar sakta hai),
 * aur server ke field errors bhi wapas isi form pe dikhte hain.
 */
export function validate(f: CheckoutForm): FormErrors {
  const e: FormErrors = {};

  if (f.firstName.trim().length < 2) e.firstName = "Enter your first name.";
  if (f.lastName.trim().length < 1) e.lastName = "Enter your last name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()))
    e.email = "Enter a valid email address.";

  /* Space, dash aur +91 hata ke theek 10 ank bachne chahiye —
     wahi niyam jo purane checkout mein hai */
  if (!/^\d{10}$/.test(f.phone.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "")))
    e.phone = "Enter a 10-digit mobile number.";

  /* GSTIN sirf tab jaancha jaata hai jab bhara gaya ho.
     Bhara hua GSTIN bill pe chhapta hai aur usi ke sahaare grahak
     apna input credit leta hai — isliye aadha-adhoora number lene se
     behtar hai yahin rok dena. Khaali chhodna galti nahi hai. */
  const gstin = f.gstin.trim().toUpperCase();
  if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin))
    e.gstin = "That does not look like a valid 15-character GSTIN.";

  if (!f.country) e.country = "Select a country.";
  if (!/^\d{6}$/.test(f.pincode.trim())) e.pincode = "Enter a 6-digit PIN code.";
  if (f.address1.trim().length < 6) e.address1 = "Enter your address.";
  if (f.city.trim().length < 2) e.city = "Enter your city.";
  // State ke bina GST ka hisaab nahi ho sakta — CGST+SGST ya IGST, ye wahi tay karta hai
  if (!f.stateCode) e.stateCode = "Select your state.";

  return e;
}

/**
 * Form → wo shakal jo `/api/checkout` maangta hai.
 *
 * Backend ke paas `address` ek hi line hai. Isliye pata ke saare
 * hisse yahan JOD diye jaate hain — warna address line 2, landmark
 * aur delivery instructions kahin pahunchte hi nahi aur courier ko
 * aadha pata milta.
 *
 * Delivery instructions ko "Instructions:" ke saath alag line mein
 * rakha hai, pate ke saath ghol ke nahi — label chhapne wale ko saaf
 * dikhna chahiye ki kaun sa hissa pata hai aur kaun si hidayat.
 */
export function toCustomer(f: CheckoutForm) {
  const address = [
    f.address1.trim(),
    f.address2.trim(),
    f.landmark.trim() && `Landmark: ${f.landmark.trim()}`,
    f.deliveryInstructions.trim() &&
      `Instructions: ${f.deliveryInstructions.trim()}`,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    name: `${f.firstName.trim()} ${f.lastName.trim()}`.trim(),
    email: f.email.trim(),
    phone: f.phone.trim(),
    address,
    city: f.city.trim(),
    pincode: f.pincode.trim(),
    stateCode: f.stateCode,
    // Khaali khaana bhejne ka matlab nahi — server ke liye "diya hi nahi"
    // aur "khaali diya" ek hi baat honi chahiye.
    gstin: f.gstin.trim().toUpperCase() || undefined,
  };
}

/**
 * Razorpay ke modal mein kaun sa tarika pehle se khula mile.
 *
 * Hamare chaar options mein se teen Razorpay ke apne tarike hain, to
 * user ka chunav bekaar nahi jaata — wo modal mein wahi tab kholta
 * hai. COD Razorpay ka tarika hai hi nahi (aur backend mein bhi COD
 * ka koi rasta nahi), isliye uske liye kuch nahi bhejte.
 */
export function razorpayMethod(m: PaymentMethod): string | null {
  if (m === "upi") return "upi";
  if (m === "card") return "card";
  if (m === "netbanking") return "netbanking";
  return null;
}

/** Dropdown ke liye — abhi sirf Bharat */
export const COUNTRIES = [{ code: "IN", name: "India" }] as const;

/** Shipping ke daam server ke rules se — yahan hardcode nahi */
export function expressFee(config: CheckoutFormConfig | null): number {
  return config?.shipping.flatRate ?? 99;
}

/**
 * Kya ye chunav abhi SACH mein liya jaa sakta hai?
 *
 * Express aur COD dono ab chune JAA SAKTE hain — form poora chalta
 * hai, summary bhi hisaab badalti hai. Par jahan asli paisa uthta
 * hai, wahan sach bolna padta hai:
 *
 *   Express — `/api/checkout` shipping ka tarika leta hi nahi. Order
 *     place karne dete to screen pe ₹99 zyada dikhta aur card se
 *     purana total kat-ta. Screen pe kuch, card pe kuch — checkout
 *     ki sabse buri galti.
 *
 *   COD — poore backend mein COD ka koi rasta nahi. Order banta hi
 *     nahi, bas ek adhoora record reh jaata.
 *
 * Isliye rok yahan hai, button ke gayab hone mein nahi: user poora
 * form bhar sakta hai, dekh sakta hai, aur dabate waqt saaf wajah
 * milti hai. `null` matlab sab theek — order aage badh sakta hai.
 */
export function unsupportedReason(f: CheckoutForm): string | null {
  if (f.shippingMethod === "express") {
    return "Express delivery isn’t connected to payments yet — please choose Standard Delivery to place this order.";
  }

  /* COD ab yahan se nikal gaya hai — wo sach mein chalta hai.
     Uski apni shart (order ki keemat ki seema) SERVER pe jaanchi
     jaati hai, kyunki wo paise ki baat hai. Form use pehle hi grey
     kar deta hai taaki user ko wajah pehle dikhe, par faisla wahan
     nahi hota. */
  return null;
}

/** Server ko kya bhejna hai — "cod" ya "prepaid". */
export function payMode(f: CheckoutForm): "prepaid" | "cod" {
  return f.paymentMethod === "cod" ? "cod" : "prepaid";
}
