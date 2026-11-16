"use client";

import Link from "next/link";
import { ArrowLeft, Info, ShoppingBag } from "lucide-react";

import { useCart } from "@/lib/cart-store";
import { useCartPricing } from "@/lib/use-cart-pricing";
import { Nav } from "../components/Nav";
import { SiteFooter } from "../components/footer/SiteFooter";
import { CartItemRow } from "../components/cart/CartItemRow";
import { FreeShippingBar } from "../components/cart/FreeShippingBar";
import { OrderSummary } from "../components/cart/OrderSummary";
import { CartSuggestions } from "../components/cart/CartSuggestions";
import { Notices } from "../components/cart/Notices";
import { offlineRows, rowFromPriced } from "../components/cart/cart-visuals";
import { Stagger } from "../components/motion/Stagger";

/**
 * ─────────────────────────────────────────────────────────────
 *  YOUR CART
 * ─────────────────────────────────────────────────────────────
 *  The cart's DATA is unchanged:
 *    `useCart`        → what is in the cart (localStorage)
 *    `useCartPricing` → its prices, quantity limits, shipping and tax
 *  so the header badge, this page and checkout always agree.
 *
 *  Layout: the list on the left, a sticky summary on the right; on small
 *  screens the summary follows the list and a bar at the bottom keeps the
 *  total and the checkout button in reach.
 *
 *  The cart has four states:
 *    not ready   localStorage not read yet: show nothing, or a full cart
 *                would flash as empty for a moment
 *    empty       really nothing in it
 *    priced      the full page
 *    no prices   the backend is down. The items STILL show — only the
 *                prices become "—" and checkout closes. (It used to turn
 *                the whole page into one error line: a full cart, and no
 *                way to see or change anything.)
 * ─────────────────────────────────────────────────────────────
 */
export default function NewCartPage() {
  const { setQty, remove, lines, ready } = useCart();
  const { cart, loading, error, notices } = useCartPricing();

  const jars = cart?.jarCount ?? lines.reduce((n, l) => n + l.qty, 0);

  return (
    <>
      <Nav />

      <main className="dn-shop sx-cart-page">
        <div className="sx-cart-wrap">
          <ol className="sx-steps" aria-label="Checkout progress">
            <li aria-current="step" className="is-current">
              <span>1</span>Cart
            </li>
            <li>
              <span>2</span>Details &amp; payment
            </li>
            <li>
              <span>3</span>Confirmation
            </li>
          </ol>

          <header className="sx-cart-head">
            <div>
              <h1 className="sx-title sx-cart-title">Your cart</h1>
              {ready && jars > 0 && (
                <p className="sx-cart-count">
                  {jars} {jars === 1 ? "jar" : "jars"}
                </p>
              )}
            </div>

            <Link href="/shop" className="sx-link-btn sx-cart-continue">
              <ArrowLeft size={16} strokeWidth={1.8} aria-hidden />
              Continue shopping
            </Link>
          </header>

          <CartBody
            ready={ready}
            lines={lines}
            cart={cart}
            loading={loading}
            error={error}
            notices={notices}
            setQty={setQty}
            remove={remove}
          />
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

function CartBody({
  ready,
  lines,
  cart,
  loading,
  error,
  notices,
  setQty,
  remove,
}: {
  ready: boolean;
  lines: ReturnType<typeof useCart>["lines"];
  cart: ReturnType<typeof useCartPricing>["cart"];
  loading: boolean;
  error: string | null;
  notices: string[];
  setQty: (id: string, qty: number) => void;
  remove: (id: string) => void;
}) {
  if (!ready) return <p className="sx-cart-quiet">Loading your cart…</p>;

  if (lines.length === 0 || (cart && cart.lines.length === 0)) {
    return (
      <>
        <Notices notices={notices} />
        <div className="sx-cart-empty">
          <span className="sx-cart-empty-icon" aria-hidden>
            <ShoppingBag size={34} strokeWidth={1.4} />
          </span>
          <h2>Your cart is empty</h2>
          <p>Pick a jar or two and they will wait for you here.</p>
          <Link href="/shop" className="sx-btn sx-btn-primary sx-btn-lg">
            Explore our honeys
          </Link>
        </div>
      </>
    );
  }

  // Prices have not come back yet and there is no error: first load
  if (!cart && !error) return <p className="sx-cart-quiet">Loading your cart…</p>;

  const rows = cart ? cart.lines.map(rowFromPriced) : offlineRows(lines);

  return (
    <>
      <Notices notices={notices} />

      {error && (
        <p className="sx-notice is-warn" role="status">
          <Info size={18} strokeWidth={1.8} aria-hidden />
          Prices are unavailable right now, so checkout is paused. Your items are safe — please
          try again in a moment.
        </p>
      )}

      {/* While prices reload the old numbers stay, just dimmed — wiping the
          cart to "Loading…" on every change feels broken */}
      <div className={`sx-cart-grid${loading ? " is-busy" : ""}`}>
        <section className="sx-cart-list" aria-label="Items in your cart">
          <FreeShippingBar cart={cart} />

          <Stagger as="ul" className="sx-clist" gap={0.08} y={18}>
            {rows.map((row) => (
              <CartItemRow
                key={row.lineId}
                line={row}
                onDecrease={() => setQty(row.lineId, row.qty - 1)}
                onIncrease={() => setQty(row.lineId, row.qty + 1)}
                onRemove={() => remove(row.lineId)}
              />
            ))}
          </Stagger>
        </section>

        <OrderSummary cart={cart} />
      </div>

      {/* Suggestions sit OUTSIDE the grid. Inside, they became its second
          row, and a short cart beside a tall summary left a big gap. */}
      <CartSuggestions />
    </>
  );
}
