"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShoppingBag, User } from "lucide-react";
import { useCart } from "@/lib/cart-store";
import {
  brandName,
  brandTagline,
  cartHref,
  navigationItems,
} from "../../landing-content";
import { MobileMenu } from "./MobileMenu";
import { isHome, splitHref, useNavigateTo } from "./section-nav";

/**
 * SITE HEADER: the same bar on every page, home and gifting included.
 *
 * It is a solid cream bar fixed to the top of the screen, always the same height
 * (`--dn-header-h`, see theme.css), with a hairline that fades in once the page scrolls.
 * A spacer of the same height is rendered in flow, so nothing slides under it.
 *
 *   logo | Home  Our story  Our inspiration  Our honey  Shop  Gifting  Contact | account  cart
 *
 * Its side margins match the footer's, so the two line up. Links are Inter, the page you are
 * on carries a gold underline, and on a phone held upright the links become a menu button.
 *
 * Before this there were two headers that had drifted apart (one transparent and inside the
 * home hero, one loose at the top of other pages) plus a third on the gifting page. The home
 * hero still reads this bar's position: `data-hero-header` is how HeroMediaFrame finds where the
 * artwork may start, so the attribute stays.
 */

/** Pages that belong to a nav link besides its own address. */
const SECTIONS: Record<string, string[]> = { "/honey": ["/honey", "/guide"] };

function Brand({ onNavigate }: { onNavigate: (e: React.MouseEvent) => void }) {
  return (
    // The logo file already carries "ROOTED IN RURAL INDIA" under the wordmark.
    <Link
      href="/"
      onClick={onNavigate}
      aria-label={`${brandName}: ${brandTagline}`}
      className="dn-hdr__brand"
    >
      <Image
        src="/images/dihat-logo-v2.png"
        alt={`${brandName}: ${brandTagline}`}
        width={1600}
        height={620}
        sizes="140px"
        loading="eager"
        fetchPriority="high"
      />
    </Link>
  );
}

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const navigate = useNavigateTo();
  const { count, ready } = useCart();

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  /* The page you are on. Section links ("Our honeys") are never marked: underlining one would
     mean "you are here", which on the home page is a scroll-spy nobody asked for. */
  const isActive = (href: string) => {
    const { path, hash } = splitHref(href);
    if (hash) return false;
    if (path === "/") return isHome(pathname);
    // A section stays lit on its own sub-pages: /honey/tulsi and /guide/... are "Our honey".
    return (SECTIONS[path] ?? [path]).some((p) => pathname === p || pathname.startsWith(`${p}/`));
  };

  const onNavigate = (href: string) => (e: React.MouseEvent) => {
    if (navigate(href)) e.preventDefault();
  };

  const items = ready ? count : 0;

  return (
    <>
      {/* In-flow twin of the fixed bar, so page content starts below it. */}
      <div className="dn-hdr-spacer" aria-hidden />

      <header className="dn-hdr" data-hero-header data-scrolled={scrolled ? "" : undefined}>
        <div className="dn-hdr__inner">
          <Brand onNavigate={onNavigate("/")} />

          <nav className="dn-nav-inline" aria-label="Main">
            {navigationItems.map((item) => {
              const current = isActive(item.href);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={onNavigate(item.href)}
                  aria-current={current ? "page" : undefined}
                  className="dn-nav-link"
                  data-current={current ? "" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="dn-hdr__actions">
            {/* The person icon opens the customer's own orders, never the admin login. */}
            <Link href="/orders" aria-label="My orders" className="dn-hdr__icon dn-hdr__account">
              <User strokeWidth={1.5} className="size-5" />
            </Link>

            {/* The cart stays an icon at every width, with its count visible. */}
            <a
              href={cartHref}
              data-cart-target
              aria-label={`Cart, ${items} ${items === 1 ? "item" : "items"}`}
              className="dn-hdr__icon dn-hdr__cart"
            >
              <ShoppingBag strokeWidth={1.5} className="size-5" />
              {/* 0 until the store is ready: the count comes from localStorage, and printing it
                  during the server render would make the two HTMLs disagree. */}
              <span className="dn-hdr__badge" data-empty={items === 0 ? "" : undefined}>
                {items}
              </span>
            </a>

            <button
              ref={toggle}
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
              className="dn-hdr__icon dn-nav-toggle"
            >
              <Menu strokeWidth={1.5} className="size-6" />
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <MobileMenu
          isActive={isActive}
          onClose={() => {
            setMenuOpen(false);
            /* `preventScroll` matters: a plain focus() scrolls the (top-of-page) menu button
               into view and would undo a section link the visitor just tapped. */
            toggle.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </>
  );
}
