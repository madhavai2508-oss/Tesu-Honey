/**
 * Daayein kinare ka scroll indicator — vertical text, uske neeche
 * patli lakeer aur ek chhota dot.
 *
 * `writing-mode: vertical-rl` se text sach mein vertical hota hai
 * (rotate transform se nahi) — isse letter-spacing aur line-height
 * theek se kaam karte hain, aur screen reader ke liye bhi ye normal
 * text hi rehta hai.
 */
export function ScrollIndicator() {
  return (
    <div
      className="pointer-events-none absolute bottom-[clamp(28px,6vh,68px)] right-[clamp(14px,1.8vw,28px)] hidden flex-col items-center gap-3 md:flex"
      aria-hidden
    >
      <span
        className="lowercase"
        style={{
          writingMode: "vertical-rl",
          fontFamily: "var(--dn-font-body)",
          fontSize: "clamp(9.5px, 0.72vw, 11px)",
          letterSpacing: "0.14em",
          color: "var(--dn-olive-soft)",
        }}
      >
        scroll to explore
      </span>

      {/* Patli lakeer */}
      <span
        className="block w-px"
        style={{
          height: "clamp(34px, 6vh, 62px)",
          background: "var(--dn-olive-soft)",
          opacity: 0.55,
        }}
      />

      {/* Chhota dot */}
      <span
        className="block size-[3px] rounded-full"
        style={{ background: "var(--dn-olive-soft)" }}
      />
    </div>
  );
}
