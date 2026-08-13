"use client";

import { useState } from "react";
import { UserRound, ShoppingBag, Menu, X } from "lucide-react";
import {
  brandName,
  brandTagline,
  navigationItems,
  accountHref,
  cartHref,
} from "../landing-content";

/**
 * Navbar — reference ke hisaab se: baayein brand + tagline, beech
 * mein chhoti serif nav (active link ke neeche patli line), daayein
 * account aur bag ke outline icons.
 *
 * Icons ka strokeWidth 1.1 hai — Lucide ka default 2 is design ke
 * liye bahut mota lagta hai; yahan sab kuch patli ink line hai.
 *
 * Mobile pe nav links hamburger mein chale jaate hain (brief: mobile
 * ko desktop ka nichoda hua roop mat banao).
 */
export function Nav() {
  const [open, setOpen] = useState(false);

  return (
    <header className="relative z-30 w-full">
      <div className="flex items-start justify-between px-[clamp(18px,3.2vw,44px)] pt-[clamp(14px,2vw,24px)]">
        {/* ---- Brand ---- */}
        <a href="/new" className="block leading-none">
          <span
            className="block lowercase"
            style={{
              fontFamily: "var(--dn-font-display)",
              fontWeight: 600,
              fontSize: "clamp(26px, 2.6vw, 40px)",
              letterSpacing: "-0.005em",
              lineHeight: 1,
              color: "var(--dn-ink)",
            }}
          >
            {brandName}
          </span>
          <span
            className="mt-[3px] block lowercase"
            style={{
              fontFamily: "var(--dn-font-display)",
              fontSize: "clamp(8px, 0.72vw, 11px)",
              letterSpacing: "0.02em",
              color: "var(--dn-ink)",
              opacity: 0.85,
            }}
          >
            {brandTagline}
          </span>
        </a>

        {/* ---- Center nav (desktop) ---- */}
        <nav className="hidden items-center gap-[clamp(18px,2.4vw,34px)] pt-[6px] md:flex">
          {navigationItems.map((item) => (
            <a
              key={item.label}
              href={item.href}
              className="group relative block lowercase"
              style={{
                fontFamily: "var(--dn-font-display)",
                fontSize: "clamp(11px, 0.92vw, 14px)",
                color: "var(--dn-ink)",
              }}
            >
              {item.label}
              {/* Active link ke neeche patli line — hover pe baayein se
                  daayein badhti hai (brief: koi bhadakila effect nahi) */}
              <span
                aria-hidden
                className="absolute -bottom-[4px] left-0 h-px origin-left bg-current transition-transform duration-200 ease-out"
                style={{
                  width: "100%",
                  transform: "active" in item && item.active ? "scaleX(1)" : "scaleX(0)",
                }}
              />
              <span
                aria-hidden
                className="absolute -bottom-[4px] left-0 h-px w-full origin-left scale-x-0 bg-current transition-transform duration-200 ease-out group-hover:scale-x-100"
              />
            </a>
          ))}
        </nav>

        {/* ---- Icons ---- */}
        <div className="flex items-center gap-[clamp(14px,1.5vw,22px)] pt-[6px]">
          <a
            href={accountHref}
            aria-label="Account"
            className="opacity-70 transition-opacity hover:opacity-100"
            style={{ color: "var(--dn-ink)" }}
          >
            <UserRound strokeWidth={1.1} className="size-[clamp(15px,1.3vw,19px)]" />
          </a>
          <a
            href={cartHref}
            aria-label="Cart"
            className="opacity-70 transition-opacity hover:opacity-100"
            style={{ color: "var(--dn-ink)" }}
          >
            <ShoppingBag strokeWidth={1.1} className="size-[clamp(15px,1.3vw,19px)]" />
          </a>
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="opacity-70 transition-opacity hover:opacity-100 md:hidden"
            style={{ color: "var(--dn-ink)" }}
          >
            {open ? <X strokeWidth={1.1} className="size-5" /> : <Menu strokeWidth={1.1} className="size-5" />}
          </button>
        </div>
      </div>

      {/* ---- Mobile menu ---- */}
      {open && (
        <nav
          className="flex flex-col gap-4 px-[clamp(18px,3.2vw,44px)] pb-6 pt-6 md:hidden"
          style={{ fontFamily: "var(--dn-font-display)" }}
        >
          {navigationItems.map((item) => (
            <a
              key={item.label}
              href={item.href}
              onClick={() => setOpen(false)}
              className="lowercase"
              style={{ fontSize: "17px", color: "var(--dn-ink)" }}
            >
              {item.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
