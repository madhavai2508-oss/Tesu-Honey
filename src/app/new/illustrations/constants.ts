/**
 * Poore illustration system ka ek hi stroke-rule.
 *
 * Chhote motifs (botanicals, bee, honeycomb) ek viewBox scale pe hain,
 * bada hero scene (tree) doosre pe — isliye do stroke-width hain, par
 * dono ka canvas-ke-against ratio lagbhag barabar hai (~1% chhote motifs
 * ke liye, thoda kam bade scene ke liye — bade illustration ko thodi
 * patli line achhi lagti hai, editorial convention hai).
 *
 * Round caps/joins hamesha — koi bhi illustration inhe override na kare,
 * warna "consistent system" ka poora point khatam ho jaata hai.
 */
export const STROKE_SMALL = 2.5;
export const STROKE_LARGE = 5;

export const LINE_PROPS = {
  fill: "none",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

/**
 * Har jagah lagao jahan Math.sin/cos/hypot ka result seedha JSX numeric
 * attribute (cx, points ka koi hissa, rotate transform) mein jaata hai.
 *
 * Wajah: same formula server aur client pe chalane par bhi last decimal
 * digit mein farak aa sakta hai (alag JS engine build/optimization
 * path) — React ise hydration mismatch maan kar console mein error
 * deta hai, bhale hi pixel pe koi farak na dikhe. `geometry.ts` ke
 * `leafPath`/`petalBlob`/`stemPath` mein ye fix pehle se hai (unka apna
 * `fmt()`); baaki jagah trig seedha likhi thi to wahan ye bug tha.
 */
export const round2 = (n: number) => Math.round(n * 100) / 100;

export type IllustrationProps = {
  className?: string;
  /** Stroke color — default currentColor, taaki parent CSS (ink ya
   * kisi variety ka accent) control kare, illustration khud nahi. */
  color?: string;
};
