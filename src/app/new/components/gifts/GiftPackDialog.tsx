"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

import { formatPrice } from "@/content/products";
import { useCart } from "@/lib/cart-store";
import { track } from "@/lib/track";
import { flyToCart } from "../../lib/motion";
import { GiftBox } from "../../gifting/components/form/GiftBox";
import {
  giftChoices,
  MAX_GIFT_QTY,
  type GiftPack,
  type GiftPrice,
} from "../../gift-collections";

/**
 * The "which honeys go in this box?" dialog.
 *
 * One rule: pick exactly as many honeys as the box holds — no fewer, no
 * more, and no honey twice (the same rule as the 15 bundles in the
 * database). Tapping a honey drops its jar into the live gift box on the
 * left (on a phone, the strip on top); tapping again lifts it out.
 *
 * The four-jar box can only hold all four, so it gets a "Choose all four"
 * shortcut. Smaller boxes do not: it would promise "all" and deliver two.
 *
 * `mode` is which button opened it:
 *   cart  → adds the box and closes; the buyer stays on the page
 *   order → adds the box and goes straight to the cart
 *
 * Prices are the server's. No total is shown: a bundle's price is set on
 * the server (it can be fixed or discounted), so a sum made here could
 * disagree with the cart. The cart shows the real figure.
 */
export function GiftPackDialog({
  pack,
  prices,
  mode,
  onClose,
}: {
  pack: GiftPack;
  /** Prices from the server; an empty list when the backend is unreachable */
  prices: GiftPrice[];
  mode: "cart" | "order";
  onClose: () => void;
}) {
  const { addGift } = useCart();
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const railBox = useRef<HTMLDivElement>(null);
  const stripBox = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const [chosen, setChosen] = useState<string[]>([]);
  const [qty, setQty] = useState(1);

  const complete = chosen.length === pack.size;
  const allChosen = chosen.length === giftChoices.length;
  const names = chosen
    .map((s) => giftChoices.find((h) => h.slug === s)?.shortName)
    .filter(Boolean)
    .join(" · ");

  const priceOf = (slug: string) => prices.find((x) => x.slug === slug) ?? null;

  /* Escape closes; focus moves into the dialog and Tab stays inside it;
     the page behind does not scroll; closing returns focus to the button
     that opened it. Without the focus move, a keyboard or screen-reader
     user stays on the page behind a dialog they cannot reach. */
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    panel?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !panel) return;
      const items = [
        ...panel.querySelectorAll<HTMLElement>("button:not(:disabled)"),
      ].filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
  }, [onClose]);

  function toggle(slug: string) {
    setChosen((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      // The box is full — a new honey only after one is taken out
      if (prev.length >= pack.size) return prev;
      return [...prev, slug];
    });
  }

  function toggleAll() {
    setChosen((prev) =>
      prev.length === giftChoices.length ? [] : giftChoices.map((h) => h.slug),
    );
  }

  function submit() {
    if (!complete) return;
    addGift(chosen, qty);
    track({ eventType: "add_to_cart", bundleKey: [...chosen].sort().join("-"), qty });
    if (mode === "cart") {
      // Send the filled box to the cart icon; whichever copy is visible
      const visible = [railBox.current, stripBox.current].find(
        (el) => el && el.getBoundingClientRect().width > 0,
      );
      flyToCart(visible ?? null);
    }
    onClose();
    if (mode === "order") router.push("/cart");
  }

  const boxLabel = chosen.length
    ? `Gift box with ${chosen.length} of ${pack.size} honeys: ${names}`
    : `Empty gift box, ${pack.size} honeys to choose`;
  const left = pack.size - chosen.length;

  return (
    <div
      className="dn-shop sx-gd-backdrop"
      onClick={(e) => {
        // Only a click on the scrim itself, not one that started inside
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="sx-gd"
      >
        <button type="button" onClick={onClose} aria-label="Close" className="sx-gd-x">
          ×
        </button>

        {/* ---- Phone: the box as a strip on top ---- */}
        <div className="sx-gd-strip">
          <div ref={stripBox}>
            <GiftBox selected={chosen} label={boxLabel} compact />
          </div>
          <div className="sx-gd-strip-text">
            <p className="sx-gd-count" aria-live="polite">
              {chosen.length} of {pack.size} honeys
            </p>
            {names && <p className="sx-gd-names">{names}</p>}
          </div>
        </div>

        {/* ---- Desktop: the box in the rail ---- */}
        <aside className="sx-gd-rail">
          <p className="sx-gd-eyebrow">Your gift box</p>
          <div ref={railBox}>
            <GiftBox selected={chosen} label={boxLabel} />
          </div>
          <div>
            <p className="sx-gd-count" aria-live="polite">
              {chosen.length} of {pack.size} honeys
            </p>
            <p className="sx-gd-names">{names || "Tap a honey to add its jar."}</p>
          </div>
        </aside>

        <div className="sx-gd-main">
          <h2 id={titleId} className="sx-gd-title">
            {pack.name}
          </h2>
          <p className="sx-gd-sub">
            {pack.size === 1 ? "Pick 1 honey" : `Pick ${pack.size} honeys — each one different`}
          </p>

          {pack.size === giftChoices.length && (
            <button
              type="button"
              className="sx-gd-all"
              aria-pressed={allChosen}
              onClick={toggleAll}
            >
              Choose all four
            </button>
          )}

          <ul className="sx-gd-list">
            {giftChoices.map((h) => {
              const on = chosen.includes(h.slug);
              // A full box cannot take more, but what is in it can come out
              const blocked = !on && chosen.length >= pack.size;
              const info = priceOf(h.slug);
              const off = info?.compareAt && info.compareAt > info.price ? info.compareAt : null;

              return (
                <li key={h.slug}>
                  <button
                    type="button"
                    className="sx-gd-honey"
                    aria-pressed={on}
                    disabled={blocked}
                    onClick={() => toggle(h.slug)}
                  >
                    <span className="sx-gd-jar">
                      <Image src={h.box} alt="" aria-hidden fill sizes="56px" className="object-contain" />
                    </span>
                    <span className="sx-gd-text">
                      <span className="sx-gd-name">{h.shortName}</span>
                      {/* No price at all beats an invented one when the backend is down */}
                      {info && (
                        <span className="sx-gd-price">
                          <span>
                            {formatPrice(info.price)}
                            {info.size ? ` · ${info.size}` : ""}
                          </span>
                          {off && (
                            <s>
                              <span className="sr-only">Earlier </span>
                              {formatPrice(off)}
                            </s>
                          )}
                        </span>
                      )}
                    </span>
                    <span className="sx-gd-tick" aria-hidden>
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                        <path d="M3 7.4 5.8 10 11 4.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="sx-gd-foot">
            <div className="sx-qtybar" role="group" aria-label={`${pack.name} quantity`}>
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={qty <= 1}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <output key={qty} className="sx-qtybar-num" aria-live="polite">
                {qty}
              </output>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={qty >= MAX_GIFT_QTY}
                onClick={() => setQty((q) => Math.min(MAX_GIFT_QTY, q + 1))}
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={submit}
              disabled={!complete}
              className="sx-btn sx-btn-primary sx-btn-lg"
            >
              {mode === "order" ? "Order now" : "Add to cart"}
            </button>
          </div>

          {/* An unfinished box says why the button is dim */}
          {!complete && (
            <p className="sx-gd-hint" role="status">
              Choose {left} more {left === 1 ? "honey" : "honeys"} to fill the box
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
