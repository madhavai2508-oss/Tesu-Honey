"use client";

import Image from "next/image";
import { UserRound, ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart-store";
import { accountHref, cartHref } from "../../landing-content";

/**
 * Hero ka header — ALAG navbar nahi.
 *
 * Reference mein ye hero ke andar hi baitha hai: koi background box,
 * blur, border, shadow, ya floating pill nahi. Isliye ye न sticky hai
 * न iska apna background — bas hero ke upar normal flow mein.
 *
 * Teen hisse: baayein logo, beech mein nav, daayein account + bag.
 */

/** Reference wale paanch link */
const HERO_NAV = [
  { label: "our honeys", href: "/new#honeys" },
  { label: "gift sets", href: "/new#gift" },
  { label: "our story", href: "/new#story" },
  { label: "our beekeepers", href: "/new#story" },
  { label: "journal", href: "/new#story" },
];

function Brand() {
  return (
    <a href="/new" aria-label="Dihat" className="block shrink-0">
      {/* Project ka asli logo — dobara nahi banaya.
          `dihat-logo.png` mein wordmark ke neeche "ROOTED IN RURAL
          INDIA" pehle se chhapa hua hai, bilkul reference jaisa. */}
      <Image
        src="/images/dihat-logo.png"
        alt="Dihat — rooted in rural india"
        width={1032}
        height={400}
        priority
        className="h-[clamp(38px,3.6vw,52px)] w-auto"
      />
    </a>
  );
}

function Navigation() {
  return (
    <nav className="hidden items-center gap-[clamp(22px,3.3vw,50px)] lg:flex">
      {HERO_NAV.map((item) => (
        <a
          key={item.label}
          href={item.href}
          className="lowercase transition-opacity duration-200 hover:opacity-60"
          style={{
            fontFamily: "var(--dn-font-display)",
            fontSize: "clamp(13px, 1.02vw, 16px)",
            color: "var(--dn-hero-ink)",
          }}
        >
          {item.label}
        </a>
      ))}
    </nav>
  );
}

function HeaderActions() {
  // Asli cart se count — reference mein bag pe chhota badge hai
  const { count, ready } = useCart();

  return (
    <div className="flex shrink-0 items-center gap-[clamp(16px,1.7vw,26px)]">
      <a
        href={accountHref}
        aria-label="Account"
        className="transition-opacity duration-200 hover:opacity-60"
        style={{ color: "var(--dn-hero-ink)" }}
      >
        <UserRound strokeWidth={1.1} className="size-[clamp(19px,1.6vw,23px)]" />
      </a>

      <a
        href={cartHref}
        aria-label={`Cart, ${ready ? count : 0} items`}
        className="relative transition-opacity duration-200 hover:opacity-60"
        style={{ color: "var(--dn-hero-ink)" }}
      >
        <ShoppingBag strokeWidth={1.1} className="size-[clamp(19px,1.6vw,23px)]" />
        {/* Chhota gol badge — bag ke upar-daayein */}
        <span
          className="absolute -right-[5px] -top-[5px] flex size-[15px] items-center justify-center rounded-full"
          style={{
            background: "var(--dn-hero-ink)",
            color: "var(--dn-bg)",
            fontFamily: "var(--dn-font-body)",
            fontSize: 9,
            lineHeight: 1,
          }}
        >
          {/* ready se pehle 0 — warna server aur client ka HTML alag
              ho jaata hai (cart localStorage se aata hai) */}
          {ready ? count : 0}
        </span>
      </a>
    </div>
  );
}

export function HeroHeader() {
  return (
    <header className="flex w-full items-start justify-between gap-6 px-[clamp(24px,6.5vw,94px)] pt-[clamp(22px,3.4vw,42px)]">
      <Brand />
      <div className="hidden flex-1 justify-center lg:flex">
        <Navigation />
      </div>
      <HeaderActions />
    </header>
  );
}
