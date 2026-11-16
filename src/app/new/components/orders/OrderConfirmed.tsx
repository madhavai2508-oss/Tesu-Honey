"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Check, Copy, Download, Mail, PackageCheck, Truck } from "lucide-react";

import { formatPrice } from "@/content/products";
import { contact } from "@/content/site";
import { api } from "@/lib/api";
import { prefersReducedMotion } from "../../lib/motion";

type Recap = Awaited<ReturnType<typeof api.order>>;

/**
 * The page after paying.
 *
 * One moment of motion, because this is the one moment that earns it: the
 * ring and the tick draw themselves, a small burst of honey-coloured dots
 * leaves the badge, and the rest of the page settles in underneath. With
 * reduced motion none of it plays and everything is simply there.
 *
 * Content, in order of what a buyer needs: that it worked, their order
 * number (with a copy button — it is what support asks for), what happens
 * next, the recap of what they bought, and the three things they might do:
 * download the bill, follow the order, keep shopping.
 */
export function OrderConfirmed({
  orderNumber,
  publicId,
}: {
  orderNumber?: string;
  publicId?: string;
}) {
  const root = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  const [recap, setRecap] = useState<Recap | null>(null);

  /* The recap is a bonus. If the lookup fails the page is still complete. */
  useEffect(() => {
    if (!publicId) return;
    let cancelled = false;
    api
      .order(publicId)
      .then((data) => {
        if (!cancelled) setRecap(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [publicId]);

  useGSAP(
    () => {
      const el = root.current;
      if (!el || prefersReducedMotion()) return;

      const burst = () => {
        const box = el.querySelector(".oc-burst");
        if (!box) return;
        const colours = ["#c8a24b", "#34360e", "#2e4a35", "#b25e3c"];
        for (let i = 0; i < 18; i++) {
          const dot = document.createElement("span");
          dot.className = "oc-dot";
          dot.style.background = colours[i % colours.length];
          box.appendChild(dot);
          const angle = (i / 18) * Math.PI * 2 + Math.random() * 0.4;
          const reach = 70 + Math.random() * 55;
          gsap.fromTo(
            dot,
            { x: 0, y: 0, scale: 0.2, opacity: 1 },
            {
              x: Math.cos(angle) * reach,
              y: Math.sin(angle) * reach,
              scale: 1,
              opacity: 0,
              duration: 0.9 + Math.random() * 0.3,
              ease: "power2.out",
              onComplete: () => dot.remove(),
            },
          );
        }
      };

      gsap
        .timeline({ defaults: { ease: "power3.out" } })
        .from(".oc-ring", { strokeDashoffset: 1, duration: 0.7, ease: "power2.inOut" })
        .from(".oc-tick", { strokeDashoffset: 1, duration: 0.45 }, "-=0.1")
        .from(".oc-badge", { scale: 0.86, duration: 0.55, ease: "back.out(2.2)" }, "<")
        .add(burst, "-=0.25")
        .from(".oc-rise", { opacity: 0, y: 18, duration: 0.6, stagger: 0.09 }, "-=0.45");
    },
    { scope: root },
  );

  async function copy() {
    if (!orderNumber) return;
    try {
      await navigator.clipboard.writeText(orderNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the number is on screen to copy by hand
    }
  }

  return (
    <main ref={root} className="dn-shop oc-page">
      <div className="oc-wrap">
        <div className="oc-hero">
          <div className="oc-badge-wrap">
            <div className="oc-burst" aria-hidden />
            <svg className="oc-badge" viewBox="0 0 120 120" width="112" height="112" aria-hidden>
              <circle className="oc-disc" cx="60" cy="60" r="54" />
              <circle className="oc-ring" cx="60" cy="60" r="54" pathLength="1" />
              <path className="oc-tick" d="M38 61l16 16 29-33" pathLength="1" />
            </svg>
          </div>

          <h1 className="sx-title oc-title oc-rise">Thank you</h1>
          <p className="oc-line oc-rise">
            We have received your order. A confirmation email is on its way.
          </p>

          {orderNumber && (
            <div className="oc-number oc-rise">
              <div>
                <span className="oc-number-label">Order number</span>
                <strong>{orderNumber}</strong>
              </div>
              <button type="button" className="sx-btn sx-btn-ghost oc-copy" onClick={copy}>
                {copied ? (
                  <>
                    <Check size={16} strokeWidth={2.4} aria-hidden /> Copied
                  </>
                ) : (
                  <>
                    <Copy size={16} strokeWidth={1.8} aria-hidden /> Copy
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        <ol className="oc-next oc-rise" aria-label="What happens next">
          <li className="is-done">
            <span aria-hidden>
              <Check size={16} strokeWidth={2.6} />
            </span>
            <div>
              <strong>Order confirmed</strong>
              <p>We have your payment.</p>
            </div>
          </li>
          <li>
            <span aria-hidden>
              <PackageCheck size={16} strokeWidth={1.8} />
            </span>
            <div>
              <strong>Packed with care</strong>
              <p>Your honey is being prepared in our own apiary.</p>
            </div>
          </li>
          <li>
            <span aria-hidden>
              <Truck size={16} strokeWidth={1.8} />
            </span>
            <div>
              <strong>On its way</strong>
              <p>Standard delivery takes 7–8 business days.</p>
            </div>
          </li>
        </ol>

        {recap && recap.lines.length > 0 && (
          <section className="oc-recap oc-rise" aria-label="Your order">
            <h2>Your order</h2>
            <ul>
              {recap.lines.map((line, i) => (
                <li key={`${line.name}-${i}`}>
                  <span>
                    {line.name} <em>× {line.qty}</em>
                  </span>
                  <span>{formatPrice(line.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <p className="oc-recap-total">
              <span>Total</span>
              <strong>{formatPrice(recap.total)}</strong>
            </p>
          </section>
        )}

        <div className="oc-actions oc-rise">
          {publicId && (
            <Link href={`/orders/${publicId}/invoice`} className="sx-btn sx-btn-primary sx-btn-lg">
              <Download size={18} strokeWidth={1.9} aria-hidden />
              Download bill
            </Link>
          )}
          <Link href="/orders" className="sx-btn sx-btn-ghost sx-btn-lg">
            Track this order
          </Link>
          <Link href="/shop" className="sx-btn sx-btn-ghost sx-btn-lg">
            Continue shopping
          </Link>
        </div>

        <p className="oc-help oc-rise">
          <Mail size={15} strokeWidth={1.8} aria-hidden />
          Any questions? Write to us at{" "}
          <a href={`mailto:${contact.email}`}>{contact.email}</a>
        </p>
      </div>
    </main>
  );
}
