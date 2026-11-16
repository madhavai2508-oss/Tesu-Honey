"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import {
  accountApi,
  customerAuth,
  CUSTOMER_UNKNOWN,
  getCustomerServerSnapshot,
  getCustomerSnapshot,
  subscribeToCustomer,
  type OrderSummary,
} from "@/lib/account-api";
import { formatPrice } from "@/content/products";
import { Nav } from "../components/Nav";
import { SiteFooter } from "../components/footer/SiteFooter";
import { SignInPanel } from "../components/account/SignInPanel";
import { StatusPill, formatDay } from "../components/account/OrderProgress";
import { Stagger } from "../components/motion/Stagger";

/**
 * ─────────────────────────────────────────────────────────────
 *  MY ORDERS — /orders
 * ─────────────────────────────────────────────────────────────
 *  Do haalat, ek page:
 *
 *    signed out  →  sign-in panel
 *    signed in   →  order list, naya sabse upar
 *
 *  Guest order bhi yahin dikhte hain. Backend pehli sign-in pe wahi
 *  email/phone wale purane order khaate se jod deta hai, isliye
 *  "pehle bina account ke order kiya tha" wala aam mamla apne aap
 *  theek ho jaata hai — user ko kuch karna nahi padta.
 * ─────────────────────────────────────────────────────────────
 */
export default function MyOrdersPage() {
  const token = useSyncExternalStore(
    subscribeToCustomer,
    getCustomerSnapshot,
    getCustomerServerSnapshot,
  );

  /* Wahi farq jo admin shell mein hai: pehle render pe token ka jawab
     "pata nahi" hota hai, "nahi hai" nahi. Ise gadbadane ka natija
     hota hai ki poora page load hone pe signed-in user ko bhi ek pal
     ke liye sign-in form dikh jaata hai. */
  const known = token !== CUSTOMER_UNKNOWN;
  const signedIn = known && token.length > 0;

  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [error, setError] = useState("");

  /* Sign-in ke baad dobara fetch karne ka tareeka. Effect ke andar
     seedha setState karne se React cascading render ki chetavni deta
     hai (aur wo theek hai) — isliye yahan sirf ek ginti badalti hai
     aur asli kaam neeche wala effect karta hai. */
  const [reloadKey, setReloadKey] = useState(0);
  const load = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    if (!signedIn) return;

    let cancelled = false;

    accountApi
      .orders()
      .then((data) => {
        if (cancelled) return;
        setOrders(data);
        setError("");
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Could not load your orders.");
      });

    return () => {
      cancelled = true;
    };
  }, [signedIn, reloadKey]);

  return (
    <>
      <Nav />

      <main className="dn-shop dn-ord-page">
        <div className="dn-ord-wrap">
          <header className="dn-ord-head">
            <div>
              <h1 className="sx-title dn-ord-title">My orders</h1>
              <p className="dn-ord-sub">Every jar you have sent for, and where it is.</p>
            </div>

            {signedIn && (
              <button
                type="button"
                className="dn-ord-signout"
                onClick={() => {
                  customerAuth.clear();
                  setOrders(null);
                }}
              >
                Sign out
              </button>
            )}
          </header>

          {!known ? (
            <p className="dn-ord-quiet">Loading…</p>
          ) : !signedIn ? (
            <SignInPanel onSignedIn={load} />
          ) : error ? (
            <p className="dn-ord-err" role="alert">
              {error}
            </p>
          ) : orders === null ? (
            <p className="dn-ord-quiet">Fetching your orders…</p>
          ) : orders.length === 0 ? (
            <div className="dn-ord-empty">
              <p className="dn-ord-empty-title">No orders yet.</p>
              <p className="dn-ord-empty-sub">
                When you place one, it will show up here with live tracking.
              </p>
              <Link href="/shop" className="dn-ord-btn">
                Browse our honeys
              </Link>
            </div>
          ) : (
            <Stagger as="ul" className="dn-ord-list" gap={0.07}>
              {orders.map((o) => (
                <li key={o.id}>
                  {/* Poora card ek link hai. Ek order ke saath karne ko ek hi
                      cheez hai — use khol ke dekhna — to uske liye card ke
                      andar ek chhota "View" dhoondhna bekaar ka kaam hai. */}
                  <Link href={`/orders/${o.id}`} className="dn-ord-card">
                    <div className="dn-ord-card-main">
                      <p className="dn-ord-num">{o.orderNumber}</p>
                      <p className="dn-ord-meta">
                        {formatDay(o.placedAt)} · {o.itemCount}{" "}
                        {o.itemCount === 1 ? "item" : "items"}
                      </p>
                    </div>

                    <div className="dn-ord-card-tags">
                      <StatusPill state={o.fulfilment} />
                      {o.payment !== "Paid" && <StatusPill state={o.payment} />}
                    </div>

                    <p className="dn-ord-card-total">{formatPrice(o.total)}</p>
                    <span aria-hidden className="dn-ord-chev">
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </Stagger>
          )}
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
