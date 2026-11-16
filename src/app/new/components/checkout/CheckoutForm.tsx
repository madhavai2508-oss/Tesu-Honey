"use client";

import { useState } from "react";

import type { CheckoutFormConfig } from "@/lib/api";
import { formatPrice } from "@/content/products";
import {
  COUNTRIES,
  expressFee,
  type CheckoutForm as Form,
  type FormErrors,
  type PaymentMethod,
} from "../../checkout/checkout-state";
import { CheckoutStep, Field, SelectField, TextArea } from "./CheckoutFields";
import { AddressAutosuggest, type PickedAddress } from "./AddressAutosuggest";

type Setter = <K extends keyof Form>(key: K, value: Form[K]) => void;

/**
 * GSTIN — chhupa hua jab tak maanga na jaaye.
 *
 * Sau mein se ninyanwe grahak apne ghar ke liye shahad khareedte hain
 * aur unka koi GSTIN hota hi nahi. Un sabke saamne ek khaali khaana
 * rakhna, jise ve samajh bhi na payein, checkout ko lamba aur daraawna
 * banata hai — aur checkout par har extra khaana ek chhoda hua order
 * hai.
 *
 * Isliye khaana ek line ke peeche rehta hai. Jise chahiye, use dikhta
 * hai ki wo maujood hai; baaki sab uske paas se guzar jaate hain.
 */
function GstinField({
  form,
  errors,
  set,
}: {
  form: Form;
  errors: FormErrors;
  set: Setter;
}) {
  // Galat GSTIN pe khaana khula rehna chahiye, warna error dikhta hai
  // aur jis khaane ka error hai wo gaayab hota hai.
  const [open, setOpen] = useState(false);
  const shown = open || Boolean(form.gstin) || Boolean(errors.gstin);

  if (!shown) {
    return (
      <button type="button" className="dn-co-disclose" onClick={() => setOpen(true)}>
        Buying for a business? Add your GSTIN
      </button>
    );
  }

  return (
    <div className="dn-co-gstin">
      <Field
        id="gstin"
        label="GSTIN (optional)"
        autoComplete="off"
        maxLength={15}
        value={form.gstin}
        error={errors.gstin}
        onChange={(v) => set("gstin", v.toUpperCase())}
      />
      <p className="dn-co-caption">
        We’ll print this on your tax invoice so you can claim input credit.
      </p>
    </div>
  );
}

/**
 * Baayein wale chaaron step.
 *
 * Express Delivery aur Cash on Delivery poori tarah CHUNE JAA SAKTE
 * hain — form chalta hai, summary ka hisaab bhi badalta hai. Ye dono
 * abhi backend se jude nahi hain, isliye rok wahan lagti hai jahan
 * asli paisa uthta hai (dekho `unsupportedReason`), form mein nahi.
 *
 * Aisa isliye ki adha-dabba hua button user ko kuch nahi batata —
 * wo bas "toota hua" lagta hai. Chunne dene se wo dekh paata hai ki
 * cheez kaisi dikhegi aur kitne ki hai, aur wajah usi waqt milti hai
 * jab wo aage badhne ki koshish karta hai.
 */
export function CheckoutFormSteps({
  form,
  set,
  setMany,
  errors,
  config,
  stateGuessed,
  pinNotice,
  orderTotal,
  standardShipping,
}: {
  form: Form;
  set: Setter;
  /** Ek saath kai khaane — autosuggest paanch ek saath bharta hai */
  setMany: (patch: Partial<Form>) => void;
  errors: FormErrors;
  config: CheckoutFormConfig | null;
  stateGuessed: boolean;
  /** "Yahan nahi bhejte" — PIN check ka nateeja */
  pinNotice?: string;
  /** Ab tak ka total — COD ki seema isi se naapi jaati hai */
  orderTotal: number;
  /** What Standard Delivery costs for THIS cart, from the server. Null while
      the cart has not been priced. This row used to say FREE whatever the
      cart held, which contradicted the Shipping line in the summary. */
  standardShipping: { charge: number; quotation: boolean } | null;
}) {
  /*
     COD kab tak chalta hai.

     Server ke paas isi ka apna check hai aur wahi asli faisla hai; ye
     copy sirf ISLIYE hai ki user ko wajah PEHLE dikhe. Ek option jo
     click karne ke baad mana kare, us option se bura hai jo pehle hi
     bata de ki wo abhi nahi ho sakta.
  */
  const codCap = config?.cod.maxOrderValue ?? 0;
  const codOverCap = codCap > 0 && orderTotal > codCap;
  const codAllowed = (config?.cod.enabled ?? false) && !codOverCap;

  const codHint = !config
    ? undefined
    : !config.cod.enabled
      ? "Not available right now"
      : codOverCap
        ? `Not available above ${formatPrice(codCap)}`
        : "Pay the courier at your door";

  /**
   * Mappls STATE ka NAAM deta hai ("Madhya Pradesh"), par hamara form
   * CODE rakhta hai (GST ka hisaab usi se hota hai). Isliye naam ko
   * server ki state list se milaate hain. Na mile to state khaali
   * chhod dete hain — galat state chun lena galat GST hai, aur wo
   * khaali dropdown se kahin zyada mehnga padta hai.
   */
  function onPickAddress(a: PickedAddress) {
    const match = config?.states.find(
      (s) => s.name.toLowerCase() === a.state.trim().toLowerCase(),
    );

    setMany({
      address1: a.address1,
      // Mappls ke paas line 2 na ho to jo user ne likha tha wo rehne do
      address2: a.address2 || form.address2,
      city: a.city || form.city,
      pincode: a.pincode || form.pincode,
      ...(match ? { stateCode: match.code } : {}),
    });
  }

  return (
    <div className="dn-co-steps">
      {/* ── 1 ── */}
      <CheckoutStep n={1} title="Basic details" helper="Let’s start with the basics.">
        <div className="dn-co-grid2">
          <Field
            id="firstName"
            label="First name"
            autoComplete="given-name"
            value={form.firstName}
            error={errors.firstName}
            onChange={(v) => set("firstName", v)}
          />
          <Field
            id="lastName"
            label="Last name"
            autoComplete="family-name"
            value={form.lastName}
            error={errors.lastName}
            onChange={(v) => set("lastName", v)}
          />
        </div>

        <Field
          id="email"
          label="Email address"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={form.email}
          error={errors.email}
          onChange={(v) => set("email", v)}
        />
        <Field
          id="phone"
          label="Phone number"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          maxLength={14}
          value={form.phone}
          error={errors.phone}
          onChange={(v) => set("phone", v)}
        />

        <label className="dn-co-check">
          <input
            type="checkbox"
            checked={form.whatsappUpdates}
            onChange={(e) => set("whatsappUpdates", e.target.checked)}
          />
          <WhatsAppMark />
          <span>Send me WhatsApp updates about my order and new arrivals.</span>
        </label>

        <GstinField form={form} errors={errors} set={set} />
      </CheckoutStep>

      {/* ── 2 ── */}
      <CheckoutStep
        n={2}
        title="Delivery details"
        helper="Where should we deliver your goodness?"
      >
        <div className="dn-co-grid2">
          <SelectField
            id="country"
            label="Country / Region"
            autoComplete="country"
            value={form.country}
            error={errors.country}
            options={COUNTRIES}
            onChange={(v) => set("country", v)}
          />
          {/* PIN galat format ka ho to `errors.pincode`; sahi format
              par hum wahan bhejte na ho to `pinNotice` — dono ek hi
              jagah dikhte hain */}
          <Field
            id="pincode"
            label="Pincode"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            value={form.pincode}
            error={errors.pincode ?? pinNotice}
            onChange={(v) => set("pincode", v)}
          />
        </div>

        {/* Mappls autosuggest — ek pata chunte hi line 1, line 2,
            city, state aur pincode paanchon bhar jaate hain. Chaabi
            na ho to ye chup-chaap saada input ban jaata hai. */}
        <AddressAutosuggest
          id="address1"
          label="Address line 1"
          value={form.address1}
          error={errors.address1}
          onChange={(v) => set("address1", v)}
          onPick={(a) => onPickAddress(a)}
        />
        <Field
          id="address2"
          label="Address line 2 (optional)"
          autoComplete="address-line2"
          value={form.address2}
          onChange={(v) => set("address2", v)}
        />

        <div className="dn-co-grid2">
          <Field
            id="city"
            label="City"
            autoComplete="address-level2"
            value={form.city}
            error={errors.city}
            onChange={(v) => set("city", v)}
          />
          <SelectField
            id="stateCode"
            label="State"
            autoComplete="address-level1"
            value={form.stateCode}
            error={errors.stateCode}
            options={config?.states ?? []}
            onChange={(v) => set("stateCode", v)}
            /* PIN se apne aap bhari gayi state hamesha sahi nahi hoti,
               aur GST isi pe tika hai — isliye user se check karwate hain */
            hint={stateGuessed ? "Guessed from your PIN — please check." : undefined}
          />
        </div>

        <Field
          id="landmark"
          label="Landmark (optional)"
          value={form.landmark}
          onChange={(v) => set("landmark", v)}
        />
        <TextArea
          id="deliveryInstructions"
          label="Delivery instructions (optional)"
          placeholder="E.g. Leave at the main gate, call before delivery, etc."
          value={form.deliveryInstructions}
          onChange={(v) => set("deliveryInstructions", v)}
        />
      </CheckoutStep>

      {/* ── 3 ── */}
      <CheckoutStep
        n={3}
        title="Shipping method"
        helper="Choose how you’d like to receive your order."
      >
        <div className="dn-co-ship" role="radiogroup" aria-label="Shipping method">
          <label className="dn-co-ship-row">
            <input
              type="radio"
              name="shipping"
              checked={form.shippingMethod === "standard"}
              onChange={() => set("shippingMethod", "standard")}
            />
            <span className="dn-co-ship-text">
              <span className="dn-co-ship-name">Standard Delivery</span>
              <span className="dn-co-ship-sub">7–8 business days</span>
            </span>
            {standardShipping?.charge === 0 && !standardShipping.quotation ? (
              <span className="dn-co-free">FREE</span>
            ) : (
              <span className="dn-co-ship-price">
                {!standardShipping
                  ? "—"
                  : standardShipping.quotation
                    ? "Quotation"
                    : formatPrice(standardShipping.charge)}
              </span>
            )}
          </label>

          <label className="dn-co-ship-row">
            <input
              type="radio"
              name="shipping"
              checked={form.shippingMethod === "express"}
              onChange={() => set("shippingMethod", "express")}
            />
            <span className="dn-co-ship-text">
              <span className="dn-co-ship-name">Express Delivery</span>
              <span className="dn-co-ship-sub">4–5 business days</span>
            </span>
            <span className="dn-co-ship-price">{formatPrice(expressFee(config))}</span>
          </label>
        </div>
        {/* Chetavni tabhi jab wo option chuna gaya ho — hamesha likhi
            rehti to ek kaam ki line shor ban jaati */}
        {form.shippingMethod === "express" && (
          <p className="dn-co-note" role="status">
            Express delivery is a preview — orders can only be placed with
            Standard Delivery for now.
          </p>
        )}
      </CheckoutStep>

      {/* ── 4 ── */}
      <CheckoutStep
        n={4}
        title="Payment method"
        helper="Select a secure payment option."
      >
        <div className="dn-co-pay" role="radiogroup" aria-label="Payment method">
          <PayOption id="upi" label="UPI" hint="Scan a QR or pay by app" form={form} set={set} />
          <PayOption id="card" label="Card" hint="Credit or debit" form={form} set={set} />
          <PayOption id="netbanking" label="Net Banking" form={form} set={set} />
          <PayOption
            id="cod"
            label="Cash on Delivery"
            hint={codHint}
            disabled={!codAllowed}
            form={form}
            set={set}
          />
        </div>

        <p className="dn-co-note">
          {form.paymentMethod === "cod"
            ? "Please keep the exact amount ready. Our courier collects it when the parcel arrives."
            : form.paymentMethod === "upi"
              ? "You can scan a QR code or pay from any UPI app on the next screen."
              : "Card details are entered on the payment provider’s own secure window, never here."}
        </p>
      </CheckoutStep>
    </div>
  );
}

/**
 * Ek payment option.
 *
 * `disabled` sirf COD ke liye lagta hai, aur uske saath hamesha ek
 * wajah aati hai. Ek option jo bina kuch kahe dabta nahi, user ko
 * lagta hai site tooti hui hai — aur wo wahin se chala jaata hai.
 */
function PayOption({
  id,
  label,
  hint,
  disabled,
  form,
  set,
}: {
  id: PaymentMethod;
  label: string;
  hint?: string;
  disabled?: boolean;
  form: Form;
  set: Setter;
}) {
  return (
    <label className={`dn-co-pay-opt${disabled ? " is-off" : ""}`}>
      <input
        type="radio"
        name="payment"
        disabled={disabled}
        checked={form.paymentMethod === id}
        onChange={() => set("paymentMethod", id)}
      />
      <span className="dn-co-pay-text">
        <span className="dn-co-pay-label">{label}</span>
        {hint && <span className="dn-co-pay-hint">{hint}</span>}
      </span>
    </label>
  );
}

/** Chhota WhatsApp line-mark — khud banaya, kisi library se nahi */
function WhatsAppMark() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      className="dn-co-wa"
    >
      <path d="M20 11.7a8 8 0 01-11.9 7L4 20l1.4-4a8 8 0 1114.6-4.3z" />
      <path d="M9.2 9.4c.2 1.9 2.3 4.2 4.4 4.9l1-1.2 1.9.9-.4 1.4c-2.6.5-6.6-2.6-7.7-6l1.4-.6z" />
    </svg>
  );
}
