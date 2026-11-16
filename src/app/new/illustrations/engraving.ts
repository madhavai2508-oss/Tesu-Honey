/**
 * ─────────────────────────────────────────────────────────────
 *  ENGRAVING ENGINE
 * ─────────────────────────────────────────────────────────────
 *  Pen-and-ink / wood-engraving look ka poora point hi ye hai ki
 *  usme SAINKDON patli lakeerein hoti hain — foliage, hatching,
 *  cross-hatching, thatch, crop rows. Itni lakeerein haath se path
 *  data likh ke banana practical nahi hai, isliye ye sab PROCEDURAL
 *  hain: seeded loops jo stroke generate karte hain.
 *
 *  DO ZAROORI NIYAM (dono is session mein already bugs de chuke hain):
 *
 *  1. RANDOMNESS SEEDED HONI CHAHIYE — `Math.random()` KABHI nahi.
 *     Server aur client alag numbers denge to React hydration
 *     mismatch dega. `makeRng(seed)` har baar same sequence deta hai.
 *
 *  2. HAR COORDINATE ROUND HONA CHAHIYE (`r2`). Bina round kiye
 *     float ka aakhri digit server/client pe alag aa sakta hai — yahi
 *     bug `HoneycombCluster`/`Tree` mein pehle mila tha.
 *
 *  PERFORMANCE: har stroke ka apna <path> element banana DOM ko
 *  bhaari kar deta (hazaron elements). Isliye ye helpers sirf path
 *  DATA ka string dete hain, jo ek hi <path d="..."> mein jud jaata
 *  hai — 800 leaves = 1 element, 800 nahi.
 */

/** mulberry32 — chhota, tez, aur bilkul deterministic */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hydration-safe rounding — dekho upar niyam 2 */
export const r2 = (n: number) => Math.round(n * 100) / 100;

export type Rng = () => number;

/** [min,max) ke beech ek number */
export const rand = (rng: Rng, min: number, max: number) => min + rng() * (max - min);

/** Seedhi lakeer */
export const L = (x1: number, y1: number, x2: number, y2: number) =>
  `M${r2(x1)} ${r2(y1)}L${r2(x2)} ${r2(y2)}`;

/** Ek quadratic curve — zyadatar organic strokes isi se bante hain */
export const Q = (
  x: number,
  y: number,
  cx: number,
  cy: number,
  ex: number,
  ey: number,
) => `M${r2(x)} ${r2(y)}Q${r2(cx)} ${r2(cy)} ${r2(ex)} ${r2(ey)}`;

/** Cubic — jahan do tarah ka mod chahiye (S-curve) */
export const C3 = (
  x: number,
  y: number,
  c1x: number,
  c1y: number,
  c2x: number,
  c2y: number,
  ex: number,
  ey: number,
) =>
  `M${r2(x)} ${r2(y)}C${r2(c1x)} ${r2(c1y)} ${r2(c2x)} ${r2(c2y)} ${r2(ex)} ${r2(ey)}`;

/** Points ki list se ek polyline */
export function poly(pts: Array<[number, number]>): string {
  if (!pts.length) return "";
  return (
    `M${r2(pts[0][0])} ${r2(pts[0][1])}` +
    pts
      .slice(1)
      .map((p) => `L${r2(p[0])} ${r2(p[1])}`)
      .join("")
  );
}

/** Circle ka set — canopy/bush jaise organic blob ke liye */
export type Blob = { x: number; y: number; r: number };

export const insideBlobs = (blobs: Blob[], x: number, y: number) =>
  blobs.some((b) => (x - b.x) ** 2 + (y - b.y) ** 2 <= b.r * b.r);

/**
 * Blob-union ke andar random points — rejection sampling.
 * `tries` isliye taaki koi edge case infinite loop na kar de.
 */
export function pointsInBlobs(
  rng: Rng,
  blobs: Blob[],
  count: number,
): Array<[number, number]> {
  const minX = Math.min(...blobs.map((b) => b.x - b.r));
  const maxX = Math.max(...blobs.map((b) => b.x + b.r));
  const minY = Math.min(...blobs.map((b) => b.y - b.r));
  const maxY = Math.max(...blobs.map((b) => b.y + b.r));
  const out: Array<[number, number]> = [];
  let tries = 0;
  while (out.length < count && tries < count * 40) {
    tries++;
    const x = rand(rng, minX, maxX);
    const y = rand(rng, minY, maxY);
    if (insideBlobs(blobs, x, y)) out.push([x, y]);
  }
  return out;
}

/**
 * Blob-union ka BAAHRI kinara — scalloped, jaise engraving mein
 * patton ka jhund hota hai. Har circle ke gird ghoomte hain aur
 * sirf wahan chhota arc daalte hain jahan wo point kisi DOOSRE
 * circle ke andar na ho (yaani asli bahar ka kinara).
 */
export function blobOutline(rng: Rng, blobs: Blob[], step = 0.09): string {
  const d: string[] = [];
  for (const b of blobs) {
    for (let a = 0; a < Math.PI * 2; a += step) {
      const x = b.x + Math.cos(a) * b.r;
      const y = b.y + Math.sin(a) * b.r;
      const others = blobs.filter((o) => o !== b);
      if (insideBlobs(others, x, y)) continue;
      // Chhota scallop — bahar ki taraf ubhra hua
      const a2 = a + step;
      const x2 = b.x + Math.cos(a2) * b.r;
      const y2 = b.y + Math.sin(a2) * b.r;
      const mid = a + step / 2;
      const bulge = b.r + rand(rng, 2.5, 6);
      const cx = b.x + Math.cos(mid) * bulge;
      const cy = b.y + Math.sin(mid) * bulge;
      d.push(Q(x, y, cx, cy, x2, y2));
    }
  }
  return d.join("");
}

/**
 * Ek chhota patta/tick — foliage ka basic unit. Har ek thoda alag
 * angle aur lambai ka, warna pattern mechanical dikhne lagta hai.
 */
export function leafTick(rng: Rng, x: number, y: number, size: number): string {
  const a = rand(rng, 0, Math.PI * 2);
  const len = size * rand(rng, 0.7, 1.4);
  const ex = x + Math.cos(a) * len;
  const ey = y + Math.sin(a) * len;
  // Control point ko lakeer se hata ke curve dete hain
  const perp = a + Math.PI / 2;
  const bow = len * rand(rng, 0.25, 0.55);
  const cx = (x + ex) / 2 + Math.cos(perp) * bow;
  const cy = (y + ey) / 2 + Math.sin(perp) * bow;
  return Q(x, y, cx, cy, ex, ey);
}

/**
 * Parallel hatching — engraving ki jaan. `angle` radians mein,
 * `spacing` do lakeeron ke beech, aur har lakeer thodi tooti/jitteri
 * hoti hai taaki print jaisi lage, laser jaisi nahi.
 */
export function hatch({
  rng,
  x,
  y,
  w,
  h,
  angle,
  spacing,
  jitter = 0.6,
  broken = 0,
}: {
  rng: Rng;
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
  spacing: number;
  jitter?: number;
  /** 0–1: itna hissa lakeeron ka chhod diya jaata hai (halka tone) */
  broken?: number;
}): string {
  const d: string[] = [];
  const diag = Math.hypot(w, h);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const px = -dy;
  const py = dx;
  const lines = Math.ceil(diag / spacing);
  for (let i = -lines / 2; i <= lines / 2; i++) {
    if (broken > 0 && rng() < broken) continue;
    const off = i * spacing;
    const bx = cx + px * off;
    const by = cy + py * off;
    const half = diag / 2;
    let x1 = bx - dx * half;
    let y1 = by - dy * half;
    let x2 = bx + dx * half;
    let y2 = by + dy * half;
    // Clip to the rect (cheap: sample-walk se trim)
    const steps = 26;
    const pts: Array<[number, number]> = [];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const sx = x1 + (x2 - x1) * t;
      const sy = y1 + (y2 - y1) * t;
      if (sx >= x && sx <= x + w && sy >= y && sy <= y + h) pts.push([sx, sy]);
    }
    if (pts.length < 2) continue;
    x1 = pts[0][0] + rand(rng, -jitter, jitter);
    y1 = pts[0][1] + rand(rng, -jitter, jitter);
    x2 = pts[pts.length - 1][0] + rand(rng, -jitter, jitter);
    y2 = pts[pts.length - 1][1] + rand(rng, -jitter, jitter);
    // Halki si curve — bilkul seedhi lakeerein chhapi hui nahi lagti
    const mx = (x1 + x2) / 2 + rand(rng, -jitter, jitter) * 1.6;
    const my = (y1 + y2) / 2 + rand(rng, -jitter, jitter) * 1.6;
    d.push(Q(x1, y1, mx, my, x2, y2));
  }
  return d.join("");
}

/** Stippling — chhote dots, halke tone ke liye */
export function stipple(
  rng: Rng,
  x: number,
  y: number,
  w: number,
  h: number,
  count: number,
): string {
  const d: string[] = [];
  for (let i = 0; i < count; i++) {
    const px = rand(rng, x, x + w);
    const py = rand(rng, y, y + h);
    // Bahut chhoti lakeer = dot (stroke-linecap round ke saath)
    d.push(L(px, py, px + 0.35, py));
  }
  return d.join("");
}

/**
 * Ghaas ka guchha — foreground aur khet dono mein bahut lagta hai.
 */
export function grassTuft(
  rng: Rng,
  x: number,
  y: number,
  height: number,
  blades = 5,
): string {
  const d: string[] = [];
  for (let i = 0; i < blades; i++) {
    const lean = rand(rng, -0.5, 0.5);
    const hh = height * rand(rng, 0.6, 1.15);
    const bx = x + rand(rng, -height * 0.3, height * 0.3);
    d.push(Q(bx, y, bx + lean * hh * 0.4, y - hh * 0.6, bx + lean * hh, y - hh));
  }
  return d.join("");
}
