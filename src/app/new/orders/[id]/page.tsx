"use client";

import Image from "next/image";
import Link from "next/link";
import { use, useCallback, useEffect, useState, useSyncExternalStore } from "react";

import {
  accountApi,
  CUSTOMER_UNKNOWN,
  getCustomerServerSnapshot,
  getCustomerSnapshot,
  subscribeToCustomer,
  type OrderDetail,
} from "@/lib/account-api";
import { formatPrice } from "@/content/products";
import { Nav } from "../../components/Nav";
import { SiteFooter } from "../../components/footer/SiteFooter";
import { SignInPanel } from "../../components/account/SignInPanel";
import {
  OrderProgress,
  StatusPill,
  formatDay,
} from "../../components/account/OrderProgress";

/**
 * ─────────────────────────────────────────────────────────────
 *  ONE ORDER — /orders/{id}
 * ─────────────────────────────────────────────────────────────
 *  Jo aadmi yahan aata hai wo ek hi sawaal le kar aata hai: "mera
 *  parcel kahan hai". Isliye sabse upar wahi jawab hai — padaav aur
 *  courier ka number. Saamaan, daam aur pata uske NEECHE hain: wo
 *  zaroori to hain, par unhe koi roz nahi dekhta.
 * ─────────────────────────────────────────────────────────────
 */
export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const token = useSyncExternalStore(
    subscribeToCustomer,
    getCustomerSnapshot,
    getCustomerServerSnapshot,
  );

  const known = token !== CUSTOMER_UNKNOWN;
  const signedIn = known && token.length > 0;

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState("");

  // Wahi baat jo list page pe likhi hai: effect ke andar seedha
  // setState nahi, sirf ek ginti badal ke dobara fetch.
  const [reloadKey, setReloadKey] = useState(0);
  const load = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    if (!signedIn) return;

    let cancelled = false;

    accountApi
      .order(id)
      .then((data) => {
        if (cancelled) return;
        setOrder(data);
        setError("");
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Could not load this order.");
      });

    return () => {
      cancelled = true;
    };
  }, [signedIn, id, reloadKey]);

  return (
    <>
      <Nav />

      <main className="dn-shop dn-ord-page">
        <div className="dn-ord-wrap dn-ord-wrap-narrow">
          <Link href="/orders" className="dn-ord-back-link">
            ← All orders
          </Link>

          {!known ? (
            <p className="dn-ord-quiet">Loading…</p>
          ) : !signedIn ? (
            <SignInPanel onSignedIn={load} />
          ) : error ? (
            <p className="dn-ord-err" role="alert">
              {error}
            </p>
          ) : !order ? (
            <p className="dn-ord-quiet">Fetching your order…</p>
          ) : (
            <OrderBody order={order} />
          )}
        </div>
      </main>

      <SiteFooter />
    </>
  );
}

function OrderBody({ order }: { order: OrderDetail }) {
  const { totals, shipTo, tracking } = order;

  return (
    <>
      <header className="dn-ord-detail-head">
        <div>
          <h1 className="sx-title dn-ord-detail-num">{order.orderNumber}</h1>
          <p className="dn-ord-meta">Placed {formatDay(order.placedAt)}</p>
        </div>
        <div className="dn-ord-card-tags">
          <StatusPill state={order.fulfilment} />
          {order.payment !== "Paid" && <StatusPill state={order.payment} />}
        </div>
      </header>

      {/* ---- Kahan pahuncha ---- */}
      <section className="dn-ord-panel">
        <h2 className="dn-ord-panel-title">Progress</h2>
        <OrderProgress order={order} />

        {/* Courier ka khaana tabhi jab parcel sach mein nikal chuka ho.
            Khaali "Tracking: —" dikhana user ko ye sochne pe majboor
            karta hai ki kuch toota hua hai. */}
        {tracking?.awb && (
          <div className="dn-ord-track">
            <div>
              <p className="dn-ord-label">Courier</p>
              <p className="dn-ord-value">{tracking.courier ?? "—"}</p>
            </div>
            <div>
              <p className="dn-ord-label">Tracking number</p>
              <p className="dn-ord-value dn-ord-mono">{tracking.awb}</p>
            </div>
            {tracking.url && (
              <a
                href={tracking.url}
                target="_blank"
                rel="noopener noreferrer"
                className="dn-ord-btn dn-ord-btn-quiet"
              >
                Track with courier
              </a>
            )}
          </div>
        )}
      </section>

      {/* ---- Kya bheja ---- */}
      <section className="dn-ord-panel">
        <h2 className="dn-ord-panel-title">In this order</h2>

        <ul className="dn-ord-items">
          {order.lines.map((line, i) => (
            <li key={`${line.name}-${i}`} className="dn-ord-item">
              <div className="dn-ord-thumb">
                {line.imageUrl && (
                  <Image
                    src={line.imageUrl}
                    alt=""
                    aria-hidden
                    fill
                    sizes="64px"
                    className="object-contain"
                  />
                )}
              </div>
              <div className="dn-ord-item-text">
                <p className="dn-ord-item-name">{line.name}</p>
                {line.size && <p className="dn-ord-meta">{line.size}</p>}
                <p className="dn-ord-meta">Qty {line.qty}</p>
              </div>
              <p className="dn-ord-item-price">{formatPrice(line.lineTotal)}</p>
            </li>
          ))}
        </ul>

        <div className="dn-ord-totals">
          <div>
            <span>Subtotal</span>
            <span>{formatPrice(totals.subtotal)}</span>
          </div>
          {totals.discount > 0 && (
            <div className="dn-ord-off">
              <span>Discount{totals.couponCode ? ` (${totals.couponCode})` : ""}</span>
              <span>−{formatPrice(totals.discount)}</span>
            </div>
          )}
          <div>
            <span>Shipping</span>
            <span>{totals.shipping === 0 ? "FREE" : formatPrice(totals.shipping)}</span>
          </div>
          <div className="dn-ord-grand">
            <span>Total paid</span>
            <span>{formatPrice(totals.total)}</span>
          </div>
          <p className="dn-ord-meta">
            Includes {formatPrice(totals.tax)} GST
            {order.invoiceNumber ? ` · Invoice ${order.invoiceNumber}` : ""}
          </p>

          {/* Bill tabhi jab wo sach mein bani ho. Ek "download" button
              jo 404 pe le jaaye, us ek button se bura hai jo tha hi
              nahi — pehle mein user ko lagta hai kuch toota hua hai. */}
          {order.invoiceNumber && (
            <Link href={`/orders/${order.id}/invoice`} className="dn-ord-bill">
              Download bill (PDF)
            </Link>
          )}
        </div>
      </section>

      {/* ---- Kahan bheja ---- */}
      <section className="dn-ord-panel">
        <h2 className="dn-ord-panel-title">Delivery address</h2>
        <p className="dn-ord-value">{shipTo.name}</p>
        <p className="dn-ord-meta dn-ord-address">{shipTo.address}</p>
        <p className="dn-ord-meta">
          {shipTo.city} — {shipTo.pincode}
        </p>
        <p className="dn-ord-meta">{shipTo.phone}</p>
      </section>

      <p className="dn-ord-help">
        Something not right? Write to{" "}
        <a href="mailto:sales@dihat.in" className="dn-ord-link">
          sales@dihat.in
        </a>{" "}
        with your order number and we will sort it out.
      </p>
    </>
  );
}
