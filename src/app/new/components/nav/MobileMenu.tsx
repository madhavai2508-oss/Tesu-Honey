"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ShoppingBag, User, X } from "lucide-react";
import { useCart } from "@/lib/cart-store";
import {
  brandName,
  brandTagline,
  cartHref,
  navigationItems,
} from "../../landing-content";
import { useNavigateTo } from "./section-nav";

/**
 * ─────────────────────────────────────────────────────────────
 *  MOBILE MENU — a page, not a dropdown
 * ─────────────────────────────────────────────────────────────
 *  The brief is specific that this is NOT the desktop bar made small:
 *  a cream panel filling almost the whole screen, the links centred in
 *  the middle of it with a lot of air between them, and a small X in
 *  the top-right corner. The dark ground shows as a thin margin all
 *  round, which is what makes it read as a card lifted off the page
 *  rather than a sheet slid over it.
 *
 *  NOTE ON THE GROUND. The brief describes the panel as cream over "the
 *  existing dark DIhat background". This site's background is not dark
 *  — it is the same parchment #F4EADE the panel is made of, so laying
 *  cream on cream would leave no edge at all. The dark is therefore
 *  painted here as a scrim, which produces the reference's look and
 *  also does the job a scrim is for: it says the page behind is out of
 *  play.
 *
 *  THREE PARTS, NOT ONE
 *
 *  The links alone left the top and bottom thirds of the panel empty,
 *  which read as unfinished rather than spacious. So the panel is set
 *  like a page: wordmark at the head, links through the middle, and a
 *  quiet row at the foot.
 *
 *    wordmark ......................... X
 *
 *             Home
 *             Our story
 *             Our honeys
 *             Gift packs
 *
 *    ──────────────────────────────────
 *    Cart (2)                My orders
 *
 *  WHY CART IS DOWN THERE AT ALL
 *
 *  §13 says not to add Cart as another centred menu item when the
 *  mobile header already has a bag icon. It is not one — it is not
 *  centred and it is not in the nav group.
 *
 *  But it does need to be somewhere. The panel covers the header
 *  completely, so while the menu is open the bag icon is not merely
 *  small, it is gone: a shopper who opens the menu has to close it
 *  again to reach their cart. The brief also says to preserve mobile
 *  cart access, and those two lines only agree if the cart appears
 *  here in a form that is clearly secondary to the navigation.
 * ─────────────────────────────────────────────────────────────
 */

/** Everything focusable inside the panel, in tab order. */
const FOCUSABLE = "a[href], button:not([disabled])";

export function MobileMenu({
  onClose,
  isActive,
}: {
  onClose: () => void;
  /** Which link marks where the visitor currently is. */
  isActive: (href: string) => boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const navigate = useNavigateTo();
  const { count, ready } = useCart();

  useEffect(() => {
    const el = panel.current;
    if (!el) return;

    /* ---- The page behind must not scroll, and must come back ----
       The previous value is kept rather than assumed to be "" — the
       cart page sets its own overflow while a dialog is open, and
       clearing it outright would leave that page scrollable underneath
       its own modal. */
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    /* Focus goes to the X, not to whatever happens to come first in the
       markup. The first focusable is now the wordmark, and opening a
       menu only to land on "go to the homepage" is a strange place to
       start. The close button is the conventional answer and the one
       thing every visitor here might want. */
    close.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }

      /* ---- Focus trap ----
         Without this, Tab walks straight out of the panel and into the
         page underneath — which is still there, still full of links,
         and now invisible. The visitor would be tabbing through a page
         they cannot see. */
      if (e.key !== "Tab") return;

      const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;

      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  /**
   * A link tap does three things in order: run the navigation, close
   * the menu, and — only if the navigation was handled here — stop the
   * browser following the href as well.
   */
  const onLinkClick = (href: string) => (e: React.MouseEvent) => {
    if (navigate(href)) e.preventDefault();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      className="dn-menu"
      /* A click on the dark margin closes, the same as tapping away
         from any panel. The panel itself stops the click. */
      onClick={onClose}
    >
      <div
        ref={panel}
        className="dn-menu-panel"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ---- Head ---- */}
        <div className="dn-menu-head">
          <Link
            href="/"
            onClick={onLinkClick("/")}
            aria-label={`${brandName} — ${brandTagline}`}
            className="dn-menu-brand"
          >
            <Image
              src="/images/dihat-logo-v2.png"
              alt={`${brandName} — ${brandTagline}`}
              width={1600}
              height={620}
              sizes="320px"
              className="h-auto w-full"
            />
          </Link>

          <button
            ref={close}
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="dn-menu-close"
          >
            <X strokeWidth={1.1} className="size-6" />
          </button>
        </div>

        {/* ---- Links ---- */}
        <nav className="dn-menu-links" aria-label="Main">
          {navigationItems.map((item, i) => {
            const current = isActive(item.href);

            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={onLinkClick(item.href)}
                aria-current={current ? "page" : undefined}
                className="dn-menu-link"
                data-current={current ? "" : undefined}
                /* Each link comes in a beat after the one above it.
                   The index drives the delay from CSS, so the stagger
                   stays in the stylesheet with the rest of the motion
                   (and stops entirely under reduced motion). */
                style={{ "--i": i } as React.CSSProperties}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* ---- Foot ----
            Deliberately quiet: small, sans-serif, under a hairline.
            Nothing here should compete with the four serif links. */}
        <div className="dn-menu-foot">
          <a
            href={cartHref}
            className="dn-menu-foot-link"
            aria-label={`Cart, ${ready ? count : 0} ${
              (ready ? count : 0) === 1 ? "item" : "items"
            }`}
          >
            <ShoppingBag strokeWidth={1.2} className="size-[17px]" />
            {/* 0 until the store is ready — the count comes from
                localStorage, and printing it during the server render
                would make the two HTMLs disagree. */}
            <span>Cart ({ready ? count : 0})</span>
          </a>

          <Link
            href="/orders"
            onClick={onLinkClick("/orders")}
            className="dn-menu-foot-link"
          >
            <User strokeWidth={1.2} className="size-[17px]" />
            <span>My orders</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
