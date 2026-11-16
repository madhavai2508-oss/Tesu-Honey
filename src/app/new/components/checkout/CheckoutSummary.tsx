"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

import { formatPrice } from "@/content/products";
import { api, type OfferedCoupon, type PricedCart } from "@/lib/api";
import { quotationLink } from "@/lib/shipping";
import { AnimatedNumber } from "../motion/AnimatedNumber";
import { checkoutThumb } from "../cart/cart-visuals";

/**
 * Daayein wala order summary — saamaan, promo, hisaab, place order.
 *
 * Har aankda SERVER se (`/api/cart/price`). Yahan koi jodna-ghatana
 * nahi: jo total yahan dikh raha hai wahi Razorpay ko jaata hai,
 * kyunki dono ek hi jagah se aate hain.
 */
export function CheckoutSummary({
  cart,
  extraShipping,
  taxKnown,
  onApplyPromo,
  busy,
  error,
  onPlaceOrder,
}: {
  cart: PricedCart | null;
  /** Express chuna ho to uska daam — server ise abhi nahi jodta */
  extraShipping: number;
  /** State chuni gayi hai ya nahi. GST state pe nirbhar hai (CGST+SGST
      ya IGST), isliye uske bina koi asli aankda dikhana jhooth hoga. */
  taxKnown: boolean;
  /** Code lagane ko kehta hai. Khaali string matlab hata do. */
  onApplyPromo: (code: string) => void;
  busy: boolean;
  error: string;
  onPlaceOrder: () => void;
}) {
  const [promo, setPromo] = useState("");
  /** Sirf woh baat jo server tak jaane se pehle hi keh di ja sakti hai */
  const [promoNote, setPromoNote] = useState("");

  /* Codes the shop lists. A failed load just means no chips: typing a code still works. */
  const [offered, setOffered] = useState<OfferedCoupon[]>([]);
  useEffect(() => {
    let live = true;
    api.availableCoupons().then((c) => live && setOffered(c)).catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const applied = cart?.couponCode ?? null;
  const rejection = cart?.couponRejection ?? null;
  const discount = cart?.discount ?? 0;

  const items = cart?.itemCount ?? 0;
  /* More jars than the shipping ladder covers: the server refuses the order
     too, this just says why before the button is pressed. */
  const quote = cart?.needsQuotation === true;
  const shipping = (cart?.shipping ?? 0) + extraShipping;
  const total = (cart?.total ?? 0) + extraShipping;

  return (
    <>
    <aside className="dn-co-summary">
      <h2 className="dn-co-sum-title">Order summary</h2>
      <div className="dn-co-rule" />

      <ul className="dn-co-items">
        {cart?.lines.map((line) => {
          const thumb = checkoutThumb(line);
          return (
            <li key={line.lineId} className="dn-co-item">
              <div className="dn-co-thumb">
                {thumb && (
                  <Image
                    src={thumb}
                    alt=""
                    aria-hidden
                    fill
                    sizes="64px"
                    className="object-contain"
                  />
                )}
              </div>
              <div className="dn-co-item-text">
                <p className="dn-co-item-name">{line.title}</p>
                {line.subtitle && <p className="dn-co-item-sub">{line.subtitle}</p>}
                <p className="dn-co-item-qty">Qty: {line.qty}</p>
              </div>
              <p className="dn-co-item-price">{formatPrice(line.lineTotal)}</p>
            </li>
          );
        })}
      </ul>

      {/* ---- Promo ----
          Ye khaana ab sach mein kaam karta hai. Code yahan se upar
          checkout page tak jaata hai, wahan se cart dobara price hota
          hai — matlab jo chhoot yahan dikhti hai wo SERVER ne di hai,
          yahan jodi-ghatai nahi gayi. Isiliye Razorpay ko bhi wahi
          raqam jaati hai jo aankh ne dekhi. */}
      {applied ? (
        <div className="dn-co-promo-on">
          <p className="dn-co-promo-code">
            <TickMark />
            {applied} applied
          </p>
          <button
            type="button"
            className="dn-co-promo-clear"
            onClick={() => {
              setPromo("");
              setPromoNote("");
              onApplyPromo("");
            }}
          >
            Remove
          </button>
        </div>
      ) : (
        <form
          className="dn-co-promo"
          onSubmit={(e) => {
            e.preventDefault();
            const code = promo.trim();
            // Khaali code server tak bhejne ka koi matlab nahi
            if (!code) {
              setPromoNote("Enter a code first.");
              return;
            }
            setPromoNote("");
            onApplyPromo(code);
          }}
        >
          <input
            aria-label="Promo code"
            placeholder="Have a promo code?"
            value={promo}
            onChange={(e) => setPromo(e.target.value)}
            className="dn-co-promo-input"
          />
          <button type="submit" className="dn-co-promo-btn">
            Apply
          </button>
        </form>
      )}
      {!applied && offered.length > 0 && (
        <ul className="dn-co-offers" aria-label="Available offers">
          {offered.map((c) => {
            const short = Math.max(0, c.minOrderValue - (cart?.subtotal ?? 0));
            return (
              <li key={c.code}>
                <button
                  type="button"
                  className="dn-co-offer"
                  disabled={short > 0}
                  onClick={() => onApplyPromo(c.code)}
                >
                  <span className="dn-co-offer-code">{c.code}</span>
                  <span className="dn-co-offer-text">
                    {offerText(c)}
                    {short > 0 ? ` · add ${formatPrice(short)} more` : c.firstOrderOnly ? " · first order" : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {(promoNote || (!applied && rejection)) && (
        <p className="dn-co-hint" role="status">
          {promoNote || rejection}
        </p>
      )}

      <div className="dn-co-lines">
        <div className="dn-co-line">
          <span>
            Subtotal ({items} {items === 1 ? "item" : "items"})
          </span>
          <span>{cart ? formatPrice(cart.subtotal) : "—"}</span>
        </div>
        {discount > 0 && (
          <div className="dn-co-line dn-co-line-off">
            <span>Discount{applied ? ` (${applied})` : ""}</span>
            <span>−{formatPrice(discount)}</span>
          </div>
        )}
        <div className="dn-co-line">
          <span>
            Shipping
            {cart?.jarCount ? ` (${cart.jarCount} ${cart.jarCount === 1 ? "jar" : "jars"})` : ""}
          </span>
          {!cart ? (
            <span>—</span>
          ) : quote ? (
            <span>Quotation</span>
          ) : shipping === 0 ? (
            <span className="dn-co-free">FREE</span>
          ) : (
            <span>{formatPrice(shipping)}</span>
          )}
        </div>
        <div className="dn-co-line">
          <span className="dn-co-taxlabel">
            Taxes
            <span
              className="dn-co-info"
              tabIndex={0}
              role="note"
              aria-label="Taxes are included in the price shown"
              title="Included in the price shown"
            >
              i
            </span>
          </span>
          {/* GST server nikaalta hai, par wo STATE pe nirbhar hai —
              usi se tay hota hai CGST+SGST lagega ya IGST. State
              chunne se pehle koi bhi aankda dikhana anumaan hoga,
              isliye tab tak reference wali line hi sahi hai. */}
          {taxKnown && cart ? (
            <span>{formatPrice(cart.tax.total)}</span>
          ) : (
            <span className="dn-co-taxnote">Calculated at next step</span>
          )}
        </div>
      </div>

      <div className="dn-co-rule" />

      <div className="dn-co-total">
        <span>Total</span>
        <span>{cart ? <AnimatedNumber value={total} format={formatPrice} /> : "—"}</span>
      </div>
      <p className="dn-co-incl">Includes all taxes</p>

      {quote && (
        <p className="dn-co-hint" role="status">
          This is a bulk order, so shipping is quoted individually.{" "}
          <a
            href={quotationLink(cart?.jarCount ?? 0)}
            target="_blank"
            rel="noopener noreferrer"
            style={{ textDecoration: "underline" }}
          >
            Message us on WhatsApp
          </a>{" "}
          for a quotation.
        </p>
      )}

      <button
        type="button"
        onClick={onPlaceOrder}
        disabled={busy || !cart || quote}
        className="sx-btn sx-btn-primary sx-btn-lg sx-btn-block dn-co-place"
      >
        {busy ? <span className="sx-spin" aria-hidden /> : <LockMark />}
        {busy ? "Placing order…" : `Place order${cart && !quote ? ` · ${formatPrice(total)}` : ""}`}
      </button>

      {/* `key` replays the shake each time a new message arrives */}
      {error && (
        <p key={error} className="dn-co-err dn-co-err-cta sx-shake" role="alert">
          {error}
        </p>
      )}

      <p className="dn-co-secure">
        <LockMark />
        100% secure payments
      </p>

      <PaymentMarks />
    </aside>

    {/* Small screens: the summary is below the form, so the total and the
        button stay pinned within reach */}
    <div className="sx-cartbar">
      <div className="sx-cartbar-total">
        <span>Total</span>
        <strong>{cart ? formatPrice(total) : "—"}</strong>
      </div>
      <button
        type="button"
        onClick={onPlaceOrder}
        disabled={busy || !cart || quote}
        className="sx-btn sx-btn-primary"
      >
        {busy ? <span className="sx-spin" aria-hidden /> : null}
        {busy ? "Placing…" : "Place order"}
      </button>
    </div>
    </>
  );
}

function TickMark() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="dn-co-tick"
    >
      <path d="M20 6.5L9.5 17 4 11.5" />
    </svg>
  );
}

function LockMark() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      className="dn-co-lock"
    >
      <rect x="5" y="10.5" width="14" height="9.5" rx="1.6" />
      <path d="M8.4 10.5V7.9a3.6 3.6 0 017.2 0v2.6" />
    </svg>
  );
}

/**
 * Bhugtaan ke nishaan — TEXT ke roop mein, kisi brand ka logo file
 * nahi. Wajah: Visa/Mastercard/RuPay/UPI ke asli logo unke trademark
 * hain aur unke apne brand rules hote hain (naap, khaali jagah, rang).
 * Internet se uthayi hui dhundhli PNG lagane se wo rules bhi tootte
 * hain aur design bhi ganda lagta hai. Asli logo chahiye to Razorpay
 * ki brand kit se manga ke `public/images/pay/` mein daal denge.
 */
function PaymentMarks() {
  return (
    <ul className="dn-co-marks" aria-label="Accepted payment methods">
      {["UPI", "VISA", "Mastercard", "RuPay", "Razorpay"].map((m) => (
        <li key={m}>{m}</li>
      ))}
    </ul>
  );
}

/** "10% off", "₹50 off", "Free shipping" — with the cap and the minimum when there is one. */
function offerText(c: OfferedCoupon): string {
  const what =
    c.discountType === "Percent"
      ? `${c.discountValue}% off${c.maxDiscountAmount ? ` up to ${formatPrice(c.maxDiscountAmount)}` : ""}`
      : c.discountType === "Flat"
        ? `${formatPrice(c.discountValue)} off`
        : "Free shipping";
  return c.minOrderValue > 0 ? `${what} on ${formatPrice(c.minOrderValue)}+` : what;
}
