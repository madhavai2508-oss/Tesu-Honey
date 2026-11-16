"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ShoppingBag } from "lucide-react";

import { useCart } from "@/lib/cart-store";

/**
 * A pill pinned to the bottom of the screen: "3 jars in your cart · View
 * cart". It shows only on the home page (where the products are), only
 * when the cart has something in it, and only once the header's bag icon
 * has scrolled out of sight — so the buyer always has the cart within
 * reach, and the jar they just added has somewhere to fly to.
 *
 * It is always in the DOM and only fades, so `flyToCart` can measure it
 * even on the very first add, while it is still fading in.
 */
export function FloatingCart() {
  const { count, ready } = useCart();
  const pathname = usePathname();
  const [headerIconVisible, setHeaderIconVisible] = useState(true);

  useEffect(() => {
    /* The pill only renders on the home page, where the header always has
       its bag icon, so there is nothing to decide when the icon is missing. */
    const icon = document.querySelector("[data-cart-target]");
    if (!icon) return;
    const watch = new IntersectionObserver(([entry]) => setHeaderIconVisible(entry.isIntersecting));
    watch.observe(icon);
    return () => watch.disconnect();
  }, [pathname]);

  if (pathname !== "/") return null;

  const open = ready && count > 0 && !headerIconVisible;

  return (
    // A landmark of its own: the pill sits outside <main>, and screen readers (and
    // axe) expect every piece of content to be inside some landmark.
    <nav aria-label="Cart shortcut">
      <a
        href="/cart"
        data-cart-pill
        className={`sx-fcart${open ? " is-open" : ""}`}
        aria-label={`View cart, ${count} ${count === 1 ? "jar" : "jars"}`}
        tabIndex={open ? 0 : -1}
      >
        <ShoppingBag size={18} strokeWidth={1.8} aria-hidden />
        <span className="sx-fcart-count">{count}</span>
        <span>{count === 1 ? "jar in your cart" : "jars in your cart"}</span>
        <span className="sx-fcart-go" aria-hidden>
          View cart →
        </span>
      </a>
    </nav>
  );
}
