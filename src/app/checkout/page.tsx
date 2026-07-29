"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Container, Section } from "@/components/section";
import { OrderSummary } from "@/components/order-summary";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { formatPrice } from "@/content/products";
import { brand, cartCopy, checkoutCopy } from "@/content/site";
import { useCart } from "@/lib/cart-store";
import { shippingFor } from "@/lib/order";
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
};

type Customer = typeof emptyCustomer;
type Errors = Partial<Record<keyof Customer, string>>;

/** Sab check yahin ek jagah, taaki messages aur rules bikhre na rahein */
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

  return e;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { lines, subtotal, clear, ready } = useCart();

  const [customer, setCustomer] = useState<Customer>(emptyCustomer);
  const [errors, setErrors] = useState<Errors>({});
  /** Pehli baar submit dabane ke baad hi errors dikhte hain — pehle nahi,
      warna khaali form turant laal ho jaata hai */
  const [submitted, setSubmitted] = useState(false);
  const [status, setStatus] = useState<"idle" | "working" | "error">("idle");
  const [message, setMessage] = useState("");

  const total = subtotal + shippingFor(subtotal);

  function update(key: keyof Customer, value: string) {
    const next = { ...customer, [key]: value };
    setCustomer(next);
    if (submitted) setErrors(validate(next));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);

    const found = validate(customer);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // Pehli galat field pe le jao
      document.getElementById(Object.keys(found)[0])?.focus();
      return;
    }

    setStatus("working");
    setMessage("");

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines, customer }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? checkoutCopy.errors.generic);

      const scriptOk = await loadRazorpayScript();
      if (!scriptOk || !window.Razorpay) {
        throw new Error(checkoutCopy.errors.scriptFailed);
      }

      const razorpay = new window.Razorpay({
        key: data.keyId,
        order_id: data.orderId,
        amount: data.amount,
        currency: data.currency,
        name: brand.name,
        description: "Order",
        prefill: {
          name: customer.name,
          email: customer.email,
          contact: customer.phone,
        },
        // Razorpay ki payment window ka accent — brand gold
        theme: { color: "#b78419" },
        handler: async (response: RazorpayResponse) => {
          const verify = await fetch("/api/checkout/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });

          if (verify.ok) {
            clear();
            router.push(
              `/order-confirmed?ref=${encodeURIComponent(response.razorpay_payment_id)}`,
            );
          } else {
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
      setMessage(err instanceof Error ? err.message : checkoutCopy.errors.generic);
    }
  }

  if (ready && lines.length === 0) {
    return (
      <Section theme="white" height="medium">
        <Container>
          <h1 className="text-h3">{checkoutCopy.heading}</h1>
          <p className="mt-6 text-body">{cartCopy.empty}</p>
          <ButtonLink href="/shop" className="mt-10 inline-flex">
            {cartCopy.shopNow}
          </ButtonLink>
        </Container>
      </Section>
    );
  }

  return (
    <Section theme="white" height="medium">
      <Container>
        <h1 className="text-h3">{checkoutCopy.heading}</h1>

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
            <OrderSummary
              lines={lines}
              subtotal={subtotal}
              heading={checkoutCopy.orderHeading}
            />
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

            <Button
              type="submit"
              variant="tesu"
              size="tesu"
              className="mt-4 w-full md:w-auto md:self-start"
              disabled={status === "working" || !ready}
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

function Field({
  id,
  label,
  type = "text",
  inputMode,
  autoComplete,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  type?: string;
  inputMode?: "text" | "email" | "numeric" | "tel";
  autoComplete?: string;
  value: string;
  error?: string;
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
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          // py-3 mobile pe tap target ke liye — 17px base pe ~48px tall
          "mt-2 w-full border-b bg-transparent py-3 text-body outline-none transition-colors",
          error
            ? "border-destructive focus:border-destructive"
            : "border-black/20 focus:border-black",
        )}
      />
      {error && (
        <p id={`${id}-error`} className="mt-2 text-body-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
