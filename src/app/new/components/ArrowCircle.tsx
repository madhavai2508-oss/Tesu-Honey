/**
 * Kaala teer, safed gol ghere ke andar.
 *
 * Poori nayi site pe yahi ek teer chalta hai — product card, "view all
 * honeys", gift CTA, aur product page ki list. Ek hi jagah define hone
 * se sab jagah naap aur rang ek jaisa rehta hai.
 *
 * `group-hover:translate-x` parent pe `group` class chahiye — jaise
 * pehle plain teer ke saath tha, wahi behaviour bana rehta hai.
 */
export function ArrowCircle({
  size = "md",
  onDark = false,
}: {
  /** sm — card/list ke liye, md — CTA ke liye */
  size?: "sm" | "md";
  /**
   * Gehre background pe (jaise olive CTA) safed ghera theek dikhta hai,
   * par halke background pe use halka border chahiye warna wo cream
   * page mein ghul jaata hai.
   */
  onDark?: boolean;
}) {
  const px = size === "sm" ? 22 : 26;
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full transition-transform duration-200 ease-out group-hover:translate-x-[3px]"
      style={{
        width: px,
        height: px,
        background: "#ffffff",
        color: "#000000",
        // Halke page background pe safed ghera gayab ho jaata, isliye
        // ek bahut patli lakeer — gehre background pe iski zaroorat nahi
        boxShadow: onDark ? "none" : "0 0 0 1px color-mix(in srgb, var(--dn-hero-ink) 12%, transparent)",
      }}
    >
      <svg
        viewBox="0 0 24 24"
        width={size === "sm" ? 12 : 14}
        height={size === "sm" ? 12 : 14}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12h13" />
        <path d="M12 5l7 7-7 7" />
      </svg>
    </span>
  );
}
