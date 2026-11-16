"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Container, Section } from "@/components/section";
import { CartNotices, OrderSummary } from "@/components/order-summary";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { formatPrice } from "@/content/products";
import { brand, cartCopy, checkoutCopy } from "@/content/site";
import {
  api,
  ApiError,
  type CartLineRequest,
  type CheckoutFormConfig,
} from "@/lib/api";
import { useCart } from "@/lib/cart-store";
import { useCartPricing } from "@/lib/use-cart-pricing";
import { cn } from "@/lib/utils";

type RazorpayResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayInstance = { open: () => void };

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

/** Razorpay ka checkout script sirf tab load hota hai jab user pay dabata hai */
function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const emptyCustomer = {
  name: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  pincode: "",
  stateCode: "",
};

type Customer = typeof emptyCustomer;
type Errors = Partial<Record<keyof Customer, string>>;

/**
 * Client-side check — sirf turant feedback ke liye.
 * ASLI validation server pe hoti hai (ise bypass kiya jaa sakta hai),
 * aur server ke field errors bhi neeche form pe dikhte hain.
 */
function validate(c: Customer): Errors {
  const e: Errors = {};
  const { invalid } = checkoutCopy;

  if (c.name.trim().length < 2) e.name = invalid.name;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) e.email = invalid.email;
  // Space, dash aur +91 hata ke theek 10 ank bachne chahiye
  if (!/^\d{10}$/.test(c.phone.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "")))
    e.phone = invalid.phone;
  if (c.address.trim().length < 8) e.address = invalid.address;
  if (c.city.trim().length < 2) e.city = invalid.city;
  if (!/^\d{6}$/.test(c.pincode.trim())) e.pincode = invalid.pincode;
  // State ke bina GST ka hisaab nahi ho sakta — CGST+SGST ya IGST, ye wahi tay karta hai
  if (!c.stateCode) e.stateCode = "Please select your state.";

  return e;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { lines, clear, ready } = useCart();

  const [customer, setCustomer] = useState<Customer>(emptyCustomer);
  const [errors, setErrors] = useState<Errors>({});
  /** Pehli baar submit dabane ke baad hi errors dikhte hain — pehle nahi,
      warna khaali form turant laal ho jaata hai */
  const [submitted, setSubmitted] = useState(false);
  const [status, setStatus] = useState<"idle" | "working" | "error">("idle");
  const [message, setMessage] = useState("");

  const [config, setConfig] = useState<CheckoutFormConfig | null>(null);
  /** PIN se state khud bhar gayi ho to user ko batao, taaki wo check kar le */
  const [stateAutoFilled, setStateAutoFilled] = useState(false);

  // Daam state ke hisaab se badalta hai (inter-state par IGST), isliye
  // chuni hui state pricing ko bhejte hain
  const { cart, notices } = useCartPricing(customer.stateCode || undefined);

  // Form ka setup — state ki list aur shipping rules
  useEffect(() => {
    let cancelled = false;
    api
      .checkoutForm()
      .then((c) => !cancelled && setConfig(c))
      .catch(() => {
        // Dropdown na aaye to bhi form chalta rahe; submit pe server bata dega
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * PIN poora hote hi state apne aap chun jaati hai.
   *
   * `confident: false` ka matlab hai backend ne PIN ke pehle do ank se
   * andaaza lagaya hai. Tab hum dropdown ko highlight kar dete hain, kyunki
   * galat state = galat GST.
   */
  useEffect(() => {
    const pin = customer.pincode.trim();
    if (!/^\d{6}$/.test(pin)) return;

    let cancelled = false;

    api
      .pincode(pin)
      .then((info) => {
        if (cancelled || !info.stateCode) return;
        setCustomer((prev) =>
          // Jo user ne khud chuna hai use mat badlo
          prev.stateCode ? prev : { ...prev, stateCode: info.stateCode! },
        );
        setStateAutoFilled(!info.confident);
      })
      .catch(() => {
        // Lookup fail — user khud dropdown se chun lega
      });

    return () => {
      cancelled = true;
    };
  }, [customer.pincode]);

  function update(key: keyof Customer, value: string) {
    const next = { ...customer, [key]: value };
    setCustomer(next);
    if (key === "stateCode") setStateAutoFilled(false);
    if (submitted) setErrors(validate(next));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);

    const found = validate(customer);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      document.getElementById(Object.keys(found)[0])?.focus();
      return;
    }

    setStatus("working");
    setMessage("");

    try {
      // Order yahan BAN JAATA hai — payment se pehle. Isliye agar user
      // paise dekar tab band kar de, tab bhi order database mein hai aur
      // Razorpay ka webhook use confirm kar dega.
      const session = await api.startCheckout(lines as CartLineRequest[], {
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        address: customer.address,
        city: customer.city,
        pincode: customer.pincode,
        stateCode: customer.stateCode,
      });

      const scriptOk = await loadRazorpayScript();
      if (!scriptOk || !window.Razorpay) {
        throw new Error(checkoutCopy.errors.scriptFailed);
      }

      const razorpay = new window.Razorpay({
        key: session.keyId,
        order_id: session.orderId,
        amount: session.amount,
        currency: session.currency,
        name: brand.name,
        description: `Order ${session.orderNumber}`,
        prefill: {
          name: customer.name,
          email: customer.email,
          contact: customer.phone,
        },
        // Razorpay ki payment window ka accent — brand gold
        theme: { color: "#b78419" },
        handler: async (response: RazorpayResponse) => {
          try {
            const result = await api.verifyPayment({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });

            clear();
            router.push(
              `/order-confirmed?ref=${encodeURIComponent(result.orderNumber)}`,
            );
          } catch {
            // Payment ho chuka hai. Webhook use waise bhi confirm kar dega,
            // isliye user ko dara nahi rahe — bas support se kehne ko bol rahe.
            setStatus("error");
            setMessage(checkoutCopy.errors.verifyFailed);
          }
        },
        modal: {
          ondismiss: () => setStatus("idle"),
        },
      });

      razorpay.open();
    } catch (err) {
      setStatus("error");

      if (err instanceof ApiError) {
        // Server ne field-wise errors bheje ho to unhe form pe dikhao
        if (err.fieldErrors) {
          const mapped: Errors = {};
          for (const [field, msgs] of Object.entries(err.fieldErrors)) {
            mapped[field as keyof Customer] = msgs[0];
          }
          setErrors(mapped);
        }
        setMessage(err.message);
        return;
      }

      setMessage(err instanceof Error ? err.message : checkoutCopy.errors.generic);
    }
  }

  /*
     Khaali cart.

     Do haalat, dono ka nateeja ek: store khaali hai, YA server ne saari lines
     hata di (sab sold out ho gaya jab tak user form bhar raha tha). Doosri
     haalat pehle chhoot rahi thi — form khula rehta, "Pay ₹0" dikhta, aur
     submit karne pe server "Your cart is empty" bolta. Ab pehle hi saaf
     bata dete hain, notice ke saath ki hataya kyun gaya.
  */
  const nothingToBuy = ready && (lines.length === 0 || cart?.lines.length === 0);

  if (nothingToBuy) {
    return (
      <Section theme="white" height="medium">
        <Container>
          <h1 className="text-h3">{checkoutCopy.heading}</h1>
          <CartNotices notices={notices} className="mt-8" />
          <p className="mt-6 text-body">{cartCopy.empty}</p>
          <ButtonLink href="/shop" className="mt-10 inline-flex">
            {cartCopy.shopNow}
          </ButtonLink>
        </Container>
      </Section>
    );
  }

  const total = cart?.total ?? 0;

  return (
    <Section theme="white" height="medium">
      <Container>
        <h1 className="text-h3">{checkoutCopy.heading}</h1>

        {/* Sticky notices — cart.notices se nahi. Server line hataye to store
            bhi update hota hai aur agli request mein notice gayab ho jaati;
            tab user ko kabhi pata na chalta ki kya nikala gaya. */}
        <CartNotices notices={notices} className="mt-8" />

        <form
          onSubmit={onSubmit}
          noValidate
          className="mt-12 grid grid-cols-1 gap-12 md:mt-16 md:grid-cols-[1.3fr_1fr] md:gap-20"
        >
          {/* Mobile pe order summary SABSE PEHLE — user ko pehle ye dikhna
              chahiye ki wo kya khareed raha hai, tabhi wo form bharega.
              Desktop pe ye daayein taraf chala jaata hai aur scroll karte
              waqt saath chalta hai. */}
          <aside className="order-1 md:order-2 md:sticky md:top-28 md:self-start">
            {cart && (
              <OrderSummary cart={cart} heading={checkoutCopy.orderHeading} />
            )}
          </aside>

          <div className="order-2 flex flex-col gap-6 md:order-1">
            <Field
              id="name"
              label={checkoutCopy.fields.name}
              autoComplete="name"
              value={customer.name}
              error={errors.name}
              onChange={(v) => update("name", v)}
            />
            <Field
              id="email"
              label={checkoutCopy.fields.email}
              type="email"
              inputMode="email"
              autoComplete="email"
              value={customer.email}
              error={errors.email}
              onChange={(v) => update("email", v)}
            />
            <Field
              id="phone"
              label={checkoutCopy.fields.phone}
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              value={customer.phone}
              error={errors.phone}
              onChange={(v) => update("phone", v)}
              hint="For delivery updates."
            />
            <Field
              id="address"
              label={checkoutCopy.fields.address}
              autoComplete="street-address"
              value={customer.address}
              error={errors.address}
              onChange={(v) => update("address", v)}
            />
            <div className="grid grid-cols-2 gap-6">
              <Field
                id="city"
                label={checkoutCopy.fields.city}
                autoComplete="address-level2"
                value={customer.city}
                error={errors.city}
                onChange={(v) => update("city", v)}
              />
              <Field
                id="pincode"
                label={checkoutCopy.fields.pincode}
                inputMode="numeric"
                autoComplete="postal-code"
                value={customer.pincode}
                error={errors.pincode}
                onChange={(v) => update("pincode", v)}
              />
            </div>

            {/* PIN daalte hi apne aap bhar jaata hai. Dropdown phir bhi
                dikhta hai kyunki PIN se state ka andaaza hamesha sahi nahi
                hota — aur GST isi pe tika hai. */}
            <SelectField
              id="stateCode"
              label="State"
              autoComplete="address-level1"
              value={customer.stateCode}
              error={errors.stateCode}
              onChange={(v) => update("stateCode", v)}
              options={config?.states ?? []}
              placeholder={config ? "Select your state" : "Loading…"}
              hint={
                stateAutoFilled
                  ? "We guessed this from your PIN code — please check it."
                  : undefined
              }
            />

            <Button
              type="submit"
              variant="brand"
              size="brand"
              className="mt-4 w-full md:w-auto md:self-start"
              disabled={status === "working" || !ready || !cart}
            >
              {status === "working"
                ? checkoutCopy.working
                : `${checkoutCopy.pay} ${formatPrice(total)}`}
            </Button>

            {message && (
              <p className="text-body-sm text-destructive">{message}</p>
            )}
          </div>
        </form>
      </Container>
    </Section>
  );
}

const fieldClass =
  // py-3 mobile pe tap target ke liye — 17px base pe ~48px tall
  "mt-2 w-full border-b bg-transparent py-3 text-body outline-none transition-colors";

function Field({
  id,
  label,
  type = "text",
  inputMode,
  autoComplete,
  value,
  error,
  hint,
  onChange,
}: {
  id: string;
  label: string;
  type?: string;
  inputMode?: "text" | "email" | "numeric" | "tel";
  autoComplete?: string;
  value: string;
  error?: string;
  hint?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-body-sm opacity-70">
        {label}
      </label>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          fieldClass,
          error
            ? "border-destructive focus:border-destructive"
            : "border-black/20 focus:border-black",
        )}
      />
      {error ? (
        <p id={`${id}-error`} className="mt-2 text-body-sm text-destructive">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-2 text-body-sm opacity-50">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

function SelectField({
  id,
  label,
  autoComplete,
  value,
  error,
  hint,
  options,
  placeholder,
  onChange,
}: {
  id: string;
  label: string;
  autoComplete?: string;
  value: string;
  error?: string;
  hint?: string;
  options: { code: string; name: string }[];
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-body-sm opacity-70">
        {label}
      </label>
      <select
        id={id}
        autoComplete={autoComplete}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          fieldClass,
          // Native select ka apna teer hata ke apna rakha hai, taaki baaki
          // fields jaisa hi dikhe
          "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22currentColor%22 stroke-width=%221.5%22><path d=%22M6 9l6 6 6-6%22/></svg>')] bg-[length:1.1rem] bg-[right_0.25rem_center] bg-no-repeat pr-8",
          error
            ? "border-destructive focus:border-destructive"
            : hint
              ? "border-brand focus:border-black"
              : "border-black/20 focus:border-black",
        )}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.code} value={option.code}>
            {option.name}
          </option>
        ))}
      </select>
      {error ? (
        <p id={`${id}-error`} className="mt-2 text-body-sm text-destructive">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-2 text-body-sm opacity-70">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
