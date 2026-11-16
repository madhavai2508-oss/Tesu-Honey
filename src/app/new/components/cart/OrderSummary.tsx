"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, Heart, PackageCheck, ShieldCheck } from "lucide-react";

import { formatPrice } from "@/content/products";
import type { PricedCart } from "@/lib/api";
import { quotationLink, slabRows } from "@/lib/shipping";
import { AnimatedNumber } from "../motion/AnimatedNumber";

/**
 * The order summary — subtotal, shipping, total, and the way on.
 *
 * Every number is the SERVER's (`/api/cart/price`); nothing is added up
 * here. The browser's arithmetic can be changed and this same total is what
 * goes on to Razorpay.
 *
 * With no price from the server (backend down) the rows show "—" and
 * checkout stays closed.
 *
 * Shipping is priced by jar count. The tier meter shows which step of the
 * ladder this cart is on. More jars than the ladder covers is a bulk order:
 * no price, no checkout, a WhatsApp link for a quotation instead.
 *
 * Below 1024px the summary is not beside the list, so the total and the
 * checkout button also live in a bar pinned to the bottom of the screen.
 */
export function OrderSummary({ cart }: { cart: PricedCart | null }) {
  const router = useRouter();
  const priced = cart !== null;

  const items = cart?.itemCount ?? 0;
  const slabs = cart?.rules.shippingSlabs ?? [];
  const jars = cart?.jarCount ?? 0;
  const quote = cart?.needsQuotation === true;
  const freeNow = priced && !quote && cart.shipping === 0;
  const step = slabs.findIndex((s) => jars <= s.upToJars); // -1 = beyond the ladder

  const ladder = slabs.length
    ? slabRows(slabs)
        .map((r) => `${r.jars} ${formatPrice(r.charge)}`)
        .join(", ")
    : null;

  const goCheckout = () => router.push("/checkout");
  const blocked = !priced || quote;
  const blockedReason = !priced
    ? "Prices are unavailable right now"
    : quote
      ? "Bulk orders are quoted individually"
      : undefined;

  return (
    <>
      <aside className="sx-summary" aria-label="Order summary">
        <h2 className="sx-summary-title">Order summary</h2>

        <dl className="sx-summary-rows">
          <div className="sx-summary-row">
            <dt>
              Subtotal
              {priced && items > 0 && (
                <span className="sx-summary-hint">
                  {" "}
                  ({items} {items === 1 ? "item" : "items"})
                </span>
              )}
            </dt>
            <dd>
              {priced ? <AnimatedNumber value={cart.subtotal} format={formatPrice} /> : "—"}
            </dd>
          </div>

          {(cart?.discount ?? 0) > 0 && (
            <div className="sx-summary-row is-good">
              <dt>Discount</dt>
              <dd>−{formatPrice(cart!.discount)}</dd>
            </div>
          )}

          <div className="sx-summary-row">
            <dt>
              Shipping
              {priced && jars > 0 && (
                <span className="sx-summary-hint">
                  {" "}
                  ({jars} {jars === 1 ? "jar" : "jars"})
                </span>
              )}
            </dt>
            <dd>
              {!priced ? (
                "—"
              ) : quote ? (
                "Quotation"
              ) : freeNow ? (
                <span className="sx-summary-free">FREE</span>
              ) : (
                <AnimatedNumber value={cart.shipping} format={formatPrice} />
              )}
            </dd>
          </div>
        </dl>

        {/* Where this cart sits on the shipping ladder */}
        {priced && slabs.length > 0 && jars > 0 && (
          <div
            className="sx-tier"
            role="img"
            aria-label={ladder ? `Packing and shipping by jars: ${ladder}` : undefined}
          >
            <div className="sx-tier-bar" aria-hidden>
              {slabs.map((slab, i) => (
                <span key={slab.upToJars} className={step !== -1 && i <= step ? "is-on" : ""} />
              ))}
              <span className={quote ? "is-quote" : ""} />
            </div>
            <p className="sx-tier-text">
              {quote
                ? `More than ${slabs[slabs.length - 1].upToJars} jars is quoted individually`
                : freeNow
                  ? "Free shipping applied"
                  : `Up to ${slabs[step].upToJars} ${slabs[step].upToJars === 1 ? "jar" : "jars"} ships for ${formatPrice(slabs[step].charge)}`}
            </p>
          </div>
        )}

        <div className="sx-summary-total">
          <span>Total</span>
          <strong>
            {priced ? <AnimatedNumber value={cart.total} format={formatPrice} /> : "—"}
          </strong>
        </div>
        <p className="sx-summary-tax">Includes all taxes</p>

        {quote && (
          <p className="sx-summary-quote" role="status">
            Orders of more than {slabs[slabs.length - 1].upToJars} jars are quoted individually.{" "}
            <a href={quotationLink(jars)} target="_blank" rel="noopener noreferrer">
              Message us on WhatsApp
            </a>{" "}
            and we will send a quotation.
          </p>
        )}

        <button
          type="button"
          onClick={goCheckout}
          disabled={blocked}
          title={blockedReason}
          className="sx-btn sx-btn-primary sx-btn-lg sx-btn-block sx-summary-cta"
        >
          Proceed to checkout
          <ArrowRight size={18} strokeWidth={2} aria-hidden />
        </button>

        <ul className="sx-trust">
          <li>
            <ShieldCheck size={17} strokeWidth={1.6} aria-hidden />
            100% secure payments
          </li>
          <li>
            <PackageCheck size={17} strokeWidth={1.6} aria-hidden />
            Packed with care
          </li>
          <li>
            <Heart size={17} strokeWidth={1.6} aria-hidden />
            Delivered with love
          </li>
        </ul>
      </aside>

      {/* Small screens: total and checkout stay within reach */}
      <div className="sx-cartbar">
        <div className="sx-cartbar-total">
          <span>Total</span>
          <strong>{priced ? formatPrice(cart.total) : "—"}</strong>
        </div>
        {quote ? (
          <a
            href={quotationLink(jars)}
            target="_blank"
            rel="noopener noreferrer"
            className="sx-btn sx-btn-primary"
          >
            Get a quotation
            <ArrowRight size={17} strokeWidth={2} aria-hidden />
          </a>
        ) : (
          <button
            type="button"
            onClick={goCheckout}
            disabled={blocked}
            title={blockedReason}
            className="sx-btn sx-btn-primary"
          >
            Checkout
            <ArrowRight size={17} strokeWidth={2} aria-hidden />
          </button>
        )}
      </div>
    </>
  );
}
