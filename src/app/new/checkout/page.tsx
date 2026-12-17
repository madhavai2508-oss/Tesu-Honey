"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { useRouter } from "next/navigation";

import { brand } from "@/content/site";
import {
  api,
  ApiError,
  type CartLineRequest,
  type CheckoutFormConfig,
} from "@/lib/api";
import { useCart } from "@/lib/cart-store";
import { useCartPricing } from "@/lib/use-cart-pricing";
import { CheckoutFormSteps } from "../components/checkout/CheckoutForm";
import { CheckoutSummary } from "../components/checkout/CheckoutSummary";
import { CareNote } from "../components/checkout/CheckoutDecor";
import { Notices } from "../components/cart/Notices";
import {
  emptyForm,
  expressFee,
  razorpayMethod,
  toCustomer,
  unsupportedReason,
  validate,
  type CheckoutForm,
  type FormErrors,
} from "./checkout-state";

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

/** Razorpay ka script tabhi load hota hai jab user order place karta hai */
function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

/**
 * ─────────────────────────────────────────────────────────────
 *  CHECKOUT — nayi site
 * ─────────────────────────────────────────────────────────────
 *  Dikhne wala hissa poora naya hai; PAISE wala hissa bilkul wahi
 *  purana, joda-toda nahi:
 *
 *    api.startCheckout  → order pehle banta hai, payment BAAD mein.
 *                         Isliye user paise dekar tab band kar de tab
 *                         bhi order database mein hai aur Razorpay ka
 *                         webhook use confirm kar deta hai.
 *    Razorpay modal     → card/UPI ki jaankari WAHIN jaati hai, hamare
 *                         form ya state mein kabhi nahi.
 *    api.verifyPayment  → signature check ke baad hi success page.
 *
 *  Isi wajah se yahan koi nakli "order placed" nahi hai — jab tak
 *  server haan na kahe, kuch nahi hota.
 */
export default function NewCheckoutPage() {
  const router = useRouter();
  const { lines, clear, ready } = useCart();

  const [form, setForm] = useState<CheckoutForm>(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  /** Pehli baar submit ke BAAD hi errors dikhte hain — warna khaali
      form khulte hi laal ho jaata hai */
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const [config, setConfig] = useState<CheckoutFormConfig | null>(null);
  const [stateGuessed, setStateGuessed] = useState(false);
  /** PIN se kya pata chala — null matlab abhi dekha hi nahi */
  const [pin, setPin] = useState<{ serviceable: boolean; city: string | null } | null>(null);

  /* Jo promo code user ne LAGANE ko kaha hai. Chalta hai ya nahi, ye
     server tay karta hai — yahan sirf wo string padi hai jo user ne di.
     Isi ke badalne se cart dobara price hota hai, isliye jo chhoot
     dikhti hai aur jo raqam kategi, dono ek hi jawab se aate hain. */
  const [couponCode, setCouponCode] = useState("");

  /* Kuch code ek phone number pe ek hi baar chalte hain, isliye number
     bhi pricing ko bhejte hain — tabhi "already used" Pay dabane se
     PEHLE dikhta hai. Sirf jab code laga ho aur number poora ho, warna
     har ank type karne pe cart bewajah dobara price hota. */
  const phoneDigits = form.phone.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
  const couponPhone = couponCode && phoneDigits.length === 10 ? phoneDigits : undefined;

  // Daam state pe nirbhar hai (inter-state pe IGST), isliye chuni hui
  // state pricing ko bhejte hain
  const { cart, notices } = useCartPricing(
    form.stateCode || undefined,
    couponCode || undefined,
    couponPhone,
  );

  // State ki list aur shipping rules
  useEffect(() => {
    let cancelled = false;
    api
      .checkoutForm()
      .then((c) => !cancelled && setConfig(c))
      .catch(() => {
        // Dropdown na bhare to bhi form chalta hai; submit pe server bata dega
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* PIN poora hote hi state apne aap. `confident: false` matlab backend
     ne PIN ke pehle do ank se andaaza lagaya hai — tab user ko check
     karne ko kehte hain, kyunki galat state = galat GST. */
  useEffect(() => {
    const pin = form.pincode.trim();
    if (!/^\d{6}$/.test(pin)) return;

    let cancelled = false;
    api
      .pincode(pin)
      .then((info) => {
        if (cancelled) return;

        setPin({ serviceable: info.serviceable, city: info.city });

        setForm((prev) => ({
          ...prev,
          // Jo user ne KHUD bhara hai use kabhi mat chhedo — PIN ka
          // jawab sirf khaali khaane bharta hai
          stateCode: prev.stateCode || info.stateCode || "",
          city: prev.city || info.city || "",
        }));

        setStateGuessed(!info.confident && Boolean(info.stateCode));
      })
      .catch(() => {
        // Lookup fail — user khud bhar lega, checkout rukta nahi
        if (!cancelled) setPin(null);
      });

    return () => {
      cancelled = true;
    };
  }, [form.pincode]);

  function set<K extends keyof CheckoutForm>(key: K, value: CheckoutForm[K]) {
    const next = { ...form, [key]: value };
    setForm(next);
    if (key === "stateCode") setStateGuessed(false);
    if (submitted) setErrors(validate(next));
  }

  /** Autosuggest ek saath paanch khaane bharta hai — ek hi render mein */
  function setMany(patch: Partial<CheckoutForm>) {
    const next = { ...form, ...patch };
    setForm(next);
    // Pata Mappls se aaya hai, PIN ke andaaze se nahi
    if (patch.stateCode) setStateGuessed(false);
    if (submitted) setErrors(validate(next));
  }

  async function placeOrder() {
    setSubmitted(true);
    const found = validate(form);
    setErrors(found);

    if (Object.keys(found).length > 0) {
      setMessage("Please check the highlighted fields.");
      document.getElementById(Object.keys(found)[0])?.focus();
      return;
    }

    /* Chunav to ho gaya, par kya wo sach mein liya jaa sakta hai?
       Express abhi backend se juda nahi hai — uske saath aage badhne
       ka matlab hota galat raqam kaatna. */
    const blocked = unsupportedReason(form);
    if (blocked) {
      setMessage(blocked);
      return;
    }

    /* Jis PIN pe hum bhej hi nahi sakte, uska order lena sabse bura
       hai — paisa kat jaata hai aur baad mein refund karna padta hai.
       Isliye yahin rok dete hain. */
    if (pin && !pin.serviceable) {
      setMessage("We don’t deliver to this PIN code yet. Please try another one.");
      document.getElementById("pincode")?.focus();
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      /* Wahi code bhejte hain jo server ne MAAN liya hai, jo user ne
         type kiya hai wo nahi. Thukraya hua code checkout ko poora rok
         deta hai — summary mein "not recognised" dikhe aur phir order
         bhi na lage, ye do baar sazaa hai ek hi galti ki. */
      const session = await api.startCheckout(
        lines as CartLineRequest[],
        toCustomer(form),
        cart?.couponCode,
      );

      /* paymentBypassed — test order, jismein dene ko kuch hai hi nahi.
         Gateway kholna hi nahi; seedha confirmation page. */
      if (session.paymentBypassed) {
        clear();
        router.push(confirmationUrl(session.orderNumber, session.orderPublicId));
        return;
      }

      const ok = await loadRazorpayScript();
      if (!ok || !window.Razorpay) {
        throw new Error("We could not reach the payment provider. Please retry.");
      }

      const method = razorpayMethod(form.paymentMethod);

      const razorpay = new window.Razorpay({
        key: session.keyId,
        order_id: session.orderId,
        amount: session.amount,
        currency: session.currency,
        name: brand.name,
        description: `Order ${session.orderNumber}`,
        prefill: {
          name: `${form.firstName} ${form.lastName}`.trim(),
          email: form.email,
          contact: form.phone,
          // User ne jo tarika chuna, Razorpay wahi tab khol ke deta hai
          ...(method ? { method } : {}),
        },
        /* UPI chuna ho to QR sabse pehle.

           Razorpay ke UPI ke teen raaste hain: qr (screen pe code,
           doosre phone se scan), intent (usi phone pe app khulti hai),
           aur collect (UPI ID pe request jaati hai). Bina kuch kahe
           Razorpay apna kram chunta hai; laptop pe baitha grahak
           aksar QR hi chahta hai, isliye use pehle rakha hai — baaki
           dono neeche maujood rehte hain, hataye nahi gaye. */
        ...(form.paymentMethod === "upi" ? UPI_QR_FIRST : {}),
        theme: { color: "#b78419" },
        handler: async (r: RazorpayResponse) => {
          try {
            const result = await api.verifyPayment({
              razorpayOrderId: r.razorpay_order_id,
              razorpayPaymentId: r.razorpay_payment_id,
              razorpaySignature: r.razorpay_signature,
            });
            clear();
            router.push(confirmationUrl(result.orderNumber, result.orderId));
          } catch {
            // Paisa kat chuka hai. Webhook waise bhi confirm kar dega,
            // isliye user ko dara nahi rahe.
            setBusy(false);
            setMessage(
              "Payment received. We’re confirming your order — please don’t pay again.",
            );
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      });

      razorpay.open();
    } catch (err) {
      setBusy(false);

      if (err instanceof ApiError) {
        if (err.fieldErrors) {
          const mapped: FormErrors = {};
          for (const [field, msgs] of Object.entries(err.fieldErrors)) {
            mapped[field as keyof CheckoutForm] = msgs[0];
          }
          setErrors((prev) => ({ ...prev, ...mapped }));
        }
        setMessage(err.message);
        return;
      }

      setMessage(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  /* Khaali cart — do haalat, nateeja ek: store khaali hai, YA server ne
     saari lines hata di (form bharte-bharte sab sold out ho gaya). */
  const nothingToBuy = ready && (lines.length === 0 || cart?.lines.length === 0);

  return (
    <main className="dn-shop dn-co-page">
      <div className="dn-co-wrap">
        {/* Checkout has no site menu on purpose: nothing here should lead
            away. The logo is the one way back. */}
        <div className="sx-cotop">
          <Link href="/" aria-label={`${brand.name} home`} className="sx-cotop-logo">
            <Image src="/images/dihat-logo.png" alt={brand.name} width={120} height={40} priority />
          </Link>
          <p className="sx-cotop-secure">
            <Lock size={15} strokeWidth={1.8} aria-hidden />
            Secure checkout
          </p>
        </div>

        <ol className="sx-steps" aria-label="Checkout progress">
          <li className="is-done">
            <span>
              <Check size={13} strokeWidth={3} aria-hidden />
            </span>
            Cart
          </li>
          <li aria-current="step" className="is-current">
            <span>2</span>Details &amp; payment
          </li>
          <li>
            <span>3</span>Confirmation
          </li>
        </ol>

        <header className="dn-co-head">
          <h1 className="sx-title dn-co-title">Checkout</h1>
        </header>

        {nothingToBuy ? (
          <>
            <Notices notices={notices} />
            <div className="dn-co-empty">
              <p className="dn-co-empty-line">Your cart is empty.</p>
              <Link href="/shop" className="sx-btn sx-btn-primary">
                Explore our honeys
              </Link>
            </div>
          </>
        ) : (
          <>
            <Notices notices={notices} />

            <div className="dn-co-grid">
              {/* `noValidate` — browser ke apne bubble validation ki jagah
                  hamare apne inline messages, taaki design ek jaisa rahe */}
              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  placeOrder();
                }}
              >
                <CheckoutFormSteps
                  standardShipping={
                    cart ? { charge: cart.shipping, quotation: cart.needsQuotation === true } : null
                  }
                  form={form}
                  set={set}
                  setMany={setMany}
                  errors={errors}
                  config={config}
                  stateGuessed={stateGuessed}
                  pinNotice={
                    pin && !pin.serviceable
                      ? "We don’t deliver to this PIN code yet."
                      : undefined
                  }
                />
                {/* Enter dabane pe bhi order place ho — par button
                    daayein summary mein hai, isliye yahan chhupa hua
                    submit rakha hai */}
                <button type="submit" className="dn-sr" tabIndex={-1}>
                  Place order
                </button>
              </form>

              <div className="dn-co-right">
                <CheckoutSummary
                  cart={cart}
                  /* Express ka daam sirf DIKHNE ke liye judta hai —
                     server abhi ise nahi jaanta, isliye is haalat mein
                     order place bhi nahi hota. */
                  extraShipping={
                    form.shippingMethod === "express" ? expressFee(config) : 0
                  }
                  taxKnown={Boolean(form.stateCode)}
                  onApplyPromo={setCouponCode}
                  busy={busy}
                  error={message}
                  onPlaceOrder={placeOrder}
                />
                <CareNote />
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

/**
 * UPI ka khaana, QR sabse upar.
 *
 * `flows` ka kram wahi kram hai jo modal mein dikhta hai. `qr` pehle
 * hai, par `intent` aur `collect` bhi list mein hain — phone pe QR
 * dikhana bekaar hai (apne hi screen ka code apne hi phone se scan
 * nahi hota), aur wahan Razorpay khud intent aage kar deta hai.
 *
 * `show_default_blocks: true` zaroori hai, warna sirf yahi block
 * dikhta aur card/netbanking gaayab ho jaate — jabki grahak ne UPI
 * chuna hai, baaki mana nahi kiya.
 */
const UPI_QR_FIRST = {
  config: {
    display: {
      blocks: {
        upi: {
          name: "Pay using UPI",
          instruments: [{ method: "upi", flows: ["qr", "intent", "collect"] }],
        },
      },
      sequence: ["block.upi"],
      preferences: { show_default_blocks: true },
    },
  },
};

/**
 * Confirmation page ka pata.
 *
 * `ref` order number hai — wahi jo user quote karta hai. `id` uska
 * public GUID hai, jiske bina wahan bill ka button ban hi nahi sakta:
 * bill order ke id se aata hai, number se nahi.
 *
 * Dono URL mein isliye hain ki confirmation page ke paas iske alawa
 * kuch nahi hota — payment ke turant baad user aksar sign-in kiya hua
 * nahi hota, to sirf pate se hi kaam chalna chahiye.
 */
function confirmationUrl(orderNumber: string, publicId: string | undefined) {
  const ref = `ref=${encodeURIComponent(orderNumber)}`;
  return publicId
    ? `/order-confirmed?${ref}&id=${encodeURIComponent(publicId)}`
    : `/order-confirmed?${ref}`;
}
