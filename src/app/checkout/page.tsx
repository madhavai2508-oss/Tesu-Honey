"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Container, Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { formatPrice } from "@/content/products";
import { brand, cartCopy, checkoutCopy } from "@/content/site";
import { useCart } from "@/lib/cart-store";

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

export default function CheckoutPage() {
  const router = useRouter();
  const { lines, subtotal, clear, ready } = useCart();

  const [customer, setCustomer] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    pincode: "",
  });
  const [status, setStatus] = useState<"idle" | "working" | "error">("idle");
  const [message, setMessage] = useState("");

  function field(key: keyof typeof customer) {
    return {
      value: customer[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setCustomer((c) => ({ ...c, [key]: e.target.value })),
    };
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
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
            router.push("/order-confirmed");
          } else {
            setStatus("error");
            setMessage(
              checkoutCopy.errors.verifyFailed,
            );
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
          className="mt-16 grid grid-cols-1 gap-16 md:grid-cols-[1.4fr_1fr]"
        >
          <div className="flex flex-col gap-6">
            <Field label={checkoutCopy.fields.name} required {...field("name")} />
            <Field label={checkoutCopy.fields.email} type="email" required {...field("email")} />
            <Field label={checkoutCopy.fields.phone} type="tel" required {...field("phone")} />
            <Field label={checkoutCopy.fields.address} required {...field("address")} />
            <div className="grid grid-cols-2 gap-6">
              <Field label={checkoutCopy.fields.city} required {...field("city")} />
              <Field label={checkoutCopy.fields.pincode} required {...field("pincode")} />
            </div>
          </div>

          <aside className="border-t border-black/10 pt-8 md:border-t-0 md:border-l md:pt-0 md:pl-12">
            <h2 className="text-h4">{checkoutCopy.orderHeading}</h2>
            <p className="mt-8 flex justify-between text-body">
              <span>{checkoutCopy.subtotal}</span>
              <span>{formatPrice(subtotal)}</span>
            </p>
            <p className="mt-3 flex justify-between text-body-sm opacity-60">
              <span>{checkoutCopy.shipping}</span>
              <span>{checkoutCopy.shippingAtNextStep}</span>
            </p>

            <Button
              type="submit"
              variant="tesu"
              size="tesu"
              className="mt-10 w-full"
              disabled={status === "working" || !ready}
            >
              {status === "working" ? checkoutCopy.working : checkoutCopy.pay}
            </Button>

            {message && (
              <p className="mt-6 text-body-sm text-destructive">{message}</p>
            )}
          </aside>
        </form>
      </Container>
    </Section>
  );
}

function Field({
  label,
  type = "text",
  required,
  value,
  onChange,
}: {
  label: string;
  type?: string;
  required?: boolean;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const id = label.toLowerCase().replace(/\s+/g, "-");
  return (
    <div>
      <label htmlFor={id} className="text-body-sm opacity-70">
        {label}
      </label>
      <input
        id={id}
        type={type}
        required={required}
        value={value}
        onChange={onChange}
        className="mt-2 w-full border-b border-black/20 bg-transparent py-3 text-body outline-none focus:border-black"
      />
    </div>
  );
}
