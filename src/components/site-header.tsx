"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { brand, nav } from "@/content/site";
import { useCart } from "@/lib/cart-store";
import { cn } from "@/lib/utils";

/**
 * Header: logo beech mein, nav dono taraf bata hua, cart daayein.
 *
 * Homepage pe sabse upar ye transparent hota hai aur banner ke upar tairta
 * hai; scroll karte hi solid white ho jaata hai. Baaki pages pe hamesha
 * solid white.
 *
 * Zaroori: transparent hone par bhi text aur logo GEHRE (dark) hi rehte hain,
 * safed nahi. Hero banner ka background cream/halka hara hai — usme safed
 * logo aur safed nav bilkul dikhte hi nahi.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  /** Sirf homepage pe hero banner hai, isliye wahin transparent start hota hai */
  const overHero = pathname === "/";
  const transparent = overHero && !scrolled && !menuOpen;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Route badalne par menu band karo
  useEffect(() => setMenuOpen(false), [pathname]);

  // Menu khula ho to background scroll rok do
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const half = Math.ceil(nav.length / 2);
  const leftNav = nav.slice(0, half);
  const rightNav = nav.slice(half);

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 text-ink transition-colors duration-300",
          transparent ? "bg-transparent" : "border-b border-black/10 bg-paper",
        )}
      >
        <div className="mx-auto flex h-[76px] w-full max-w-[var(--page-max)] items-center px-[var(--page-pad)]">
          {/* ---- Mobile: hamburger ---- */}
          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="flex w-16 flex-col gap-[6px] md:hidden"
          >
            {/* Lines theek 1px patli — poori site ke halke feel se match karti hain */}
            <span
              className={cn(
                "h-px w-6 bg-current transition-transform",
                menuOpen && "translate-y-[7px] rotate-45",
              )}
            />
            <span
              className={cn(
                "h-px w-6 bg-current transition-opacity",
                menuOpen && "opacity-0",
              )}
            />
            <span
              className={cn(
                "h-px w-6 bg-current transition-transform",
                menuOpen && "-translate-y-[7px] -rotate-45",
              )}
            />
          </button>

          {/* ---- Desktop: baayan nav ---- */}
          <nav className="hidden flex-1 items-center gap-10 md:flex">
            {leftNav.map((item) => (
              <NavLink key={item.href} href={item.href} label={item.label} />
            ))}
          </nav>

          {/* ---- Logo, beech mein ----
              Wordmark crop (flame + "tesu"). Poore logo mein
              "FROM THE FOREST OF INDIA" wali line 76px header mein
              padhi nahi jaati. */}
          <Link
            href="/"
            aria-label={brand.name}
            className="flex flex-1 justify-center md:flex-none md:px-10"
          >
            <Image
              src="/images/logo-wordmark.png"
              alt={brand.name}
              width={500}
              height={246}
              priority
              className="h-8 w-auto"
            />
          </Link>

          {/* ---- Desktop: daayan nav + cart ---- */}
          <div className="flex flex-1 items-center justify-end gap-10">
            <nav className="hidden items-center gap-10 md:flex">
              {rightNav.map((item) => (
                <NavLink key={item.href} href={item.href} label={item.label} />
              ))}
            </nav>
            <CartLink />
          </div>
        </div>
      </header>

      {/* ---- Mobile full-screen menu ---- */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-8 bg-paper text-ink md:hidden">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-h3 font-medium"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}

      {/* Header fixed hai. Homepage pe banner uske peeche se shuru hota hai,
          baaki pages ko utni jagah chahiye. */}
      {!overHero && <div className="h-[76px]" aria-hidden />}
    </>
  );
}

function NavLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="text-body-sm transition-opacity hover:opacity-60"
    >
      {label}
    </Link>
  );
}

function CartLink() {
  const { count, ready } = useCart();
  return (
    <Link
      href="/cart"
      className="flex items-center gap-2 text-body-sm transition-opacity hover:opacity-60"
      aria-label={`Cart, ${ready ? count : 0} items`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        className="size-5"
        aria-hidden
      >
        <path d="M6 7h12l-1.2 12.2a1 1 0 0 1-1 .8H8.2a1 1 0 0 1-1-.8L6 7Z" />
        <path d="M9 7V5.5a3 3 0 0 1 6 0V7" />
      </svg>
      {/* ready se pehle 0 dikhao taaki server aur client ka HTML match kare */}
      <span className="tabular-nums">{ready ? count : 0}</span>
    </Link>
  );
}
