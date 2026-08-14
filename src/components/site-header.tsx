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
/**
 * Header ki height. Do jagah lagti hai — header ke andar, aur us spacer
 * mein jo non-homepage pages pe fixed header ki jagah bharta hai.
 * Isliye ek hi jagah likhi hai, warna dono alag ho jaate hain.
 */
const HEADER_HEIGHT = "h-[76px] md:h-[96px]";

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
        {/* `relative` isliye ki logo ko absolutely center kiya jaa sake —
            dekho neeche. */}
        <div
          className={cn(
            HEADER_HEIGHT,
            "relative mx-auto flex w-full max-w-[var(--page-max)] items-center px-[var(--page-pad)]",
          )}
        >
          {/* ---- Mobile: hamburger ---- */}
          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="flex flex-1 flex-col items-start gap-[6px] md:hidden"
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

          {/* ---- Logo, theek beech mein ----
              Poora logo — "dihat" + "ROOTED IN RURAL INDIA" tagline ke saath.

              Logo ki height thodi badhayi hai (56 → 68px desktop). Poore logo
              ki adhi height tagline le jaati hai, to purane 56px pe "dihat"
              wordmark se kaafi chhota pad jaata. Header 96px ka hai, isliye
              68px aaram se aa jaata hai. Sirf wordmark chahiye ho to
              `dihat-wordmark.png` maujood hai.

              Ise absolutely center kiya hai, flex se nahi. Flex mein logo
              tabhi center aata jab dono taraf ka content bilkul barabar
              chaudai ka ho — par baayein 2 nav links hain aur daayein 1 link
              + cart, aur mobile pe hamburger vs cart. Isliye logo hamesha
              thoda khisak jaata tha. */}
          <Link
            href="/"
            aria-label={brand.name}
            className="absolute left-1/2 -translate-x-1/2"
          >
            <Image
              /* Naya naam jaan-bujh ke. Purani file ko overwrite karte to URL
                 wahi rehta, aur browser/CDN puraana logo cache se dikhate
                 rehte. Naam badalne se har cache bypass ho jaata hai. */
              src="/images/dihat-logo-v2.png"
              alt={brand.name}
              // Asli file ka naap — isse next/image sahi aspect ratio
              // rakhta hai aur page khulte waqt jagah nahi khiskti
              width={1600}
              height={620}
              priority
              // Mobile pe thoda chhota, kyunki wahan header mein hamburger
              // aur cart ke beech kam jagah hoti hai
              className="h-14 w-auto md:h-[68px]"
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

      {/* ---- Mobile full-screen menu ----
          Link dabate hi menu band ho jaata hai. Pehle ye ek effect se hota
          tha jo pathname badalne pe chalta tha — par jab user usi page ka
          link dabata hai jispe wo already hai, pathname badalta hi nahi aur
          menu khula reh jaata tha. */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-8 bg-paper text-ink md:hidden">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="text-h3 font-medium"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}

      {/* Header fixed hai. Homepage pe banner uske peeche se shuru hota hai,
          baaki pages ko utni jagah chahiye. */}
      {!overHero && <div className={HEADER_HEIGHT} aria-hidden />}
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
