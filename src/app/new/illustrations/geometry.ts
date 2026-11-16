/**
 * ─────────────────────────────────────────────────────────────
 *  Illustration system ki BUNIYAD
 * ─────────────────────────────────────────────────────────────
 *  Har botanical illustration (Tulsi, Acacia, Multiflora, Barseem) apne
 *  patte/petal isi ek generator se banata hai — alag-alag anchor points
 *  haath se nahi ginte. Isi wajah se chaaron motif ek hi "curve family"
 *  se aate hain aur ek consistent visual system jaisa lagta hai, chaar
 *  alag illustrators ke kaam jaisa nahi.
 *
 *  Sab kuch local space mein banta hai (base point 0,0 se tip tak upar)
 *  phir rotate+translate hota hai — isliye ek hi function har angle aur
 *  size pe kaam karta hai.
 * ─────────────────────────────────────────────────────────────
 */

type Point = { x: number; y: number };

const rotate = (p: Point, deg: number): Point => {
  const r = (deg * Math.PI) / 180;
  return {
    x: p.x * Math.cos(r) - p.y * Math.sin(r),
    y: p.x * Math.sin(r) + p.y * Math.cos(r),
  };
};

const place = (p: Point, origin: Point, deg: number): Point => {
  const rp = rotate(p, deg);
  return { x: origin.x + rp.x, y: origin.y + rp.y };
};

const fmt = (n: number) => Math.round(n * 100) / 100;

/**
 * Ek patta — do bezier curves (baayin/daayin kinara) jo base se tip tak
 * jaate hain, beech mein `width` tak phailte hain. `curve` (0–1) kinare
 * ka mod tay karta hai: 0.5 lagbhag symmetric almond, kam-zyada karne se
 * ek taraf zyada jhukav aata hai (asymmetric leaf, jaise tulsi ke patte).
 *
 * ANGLE CONVENTION: `angle: 0` = seedha UPAR (jaise koi paudha ugta hai).
 * SVG mein y neeche badhta hai, isliye local tip `(0, -length)` pe hai,
 * neeche `(0, +length)` pe nahi — ye jaan-bujh kar ulta rakha hai taaki
 * "0 = upar ki taraf ugna" intuitive rahe, poore botanical system mein
 * (tana, branch, patte — sab isi convention se) .
 */
export function leafPath({
  origin,
  angle,
  length,
  width,
  curve = 0.5,
  midribBulge = 0.55,
}: {
  origin: Point;
  angle: number;
  length: number;
  width: number;
  /** 0–1: kinara kitni jaldi phailta hai. 0.5 = symmetric */
  curve?: number;
  /** Patte ka sabse chaudा hissa base se kitni door (0–1) */
  midribBulge?: number;
}): { outline: string; midrib: string } {
  const base: Point = { x: 0, y: 0 };
  const tip: Point = { x: 0, y: -length };
  const w = width / 2;
  const bulgeY = -length * midribBulge;

  // Control points — ek taraf `curve` se mod hota hai taaki patta bilkul
  // symmetric-boring na lage
  const c1L: Point = { x: -w * curve * 1.6, y: bulgeY * 0.55 };
  const c2L: Point = { x: -w, y: bulgeY };
  const c1R: Point = { x: w * (1 - curve) * 1.6, y: bulgeY * 0.55 };
  const c2R: Point = { x: w, y: bulgeY };

  const pts = [base, c1L, c2L, tip, c2R, c1R].map((p) => place(p, origin, angle));
  const [pBase, pC1L, pC2L, pTip, pC2R, pC1R] = pts;

  const outline = [
    `M ${fmt(pBase.x)} ${fmt(pBase.y)}`,
    `C ${fmt(pC1L.x)} ${fmt(pC1L.y)}, ${fmt(pC2L.x)} ${fmt(pC2L.y)}, ${fmt(pTip.x)} ${fmt(pTip.y)}`,
    `C ${fmt(pC2R.x)} ${fmt(pC2R.y)}, ${fmt(pC1R.x)} ${fmt(pC1R.y)}, ${fmt(pBase.x)} ${fmt(pBase.y)}`,
    "Z",
  ].join(" ");

  const midribEnd = place({ x: 0, y: -length * 0.94 }, origin, angle);
  const midribStart = place({ x: 0, y: -length * 0.08 }, origin, angle);
  const midrib = `M ${fmt(midribStart.x)} ${fmt(midribStart.y)} L ${fmt(midribEnd.x)} ${fmt(midribEnd.y)}`;

  return { outline, midrib };
}

/**
 * Ek gol petal (Acacia ka wattle-puff, Barseem/Multiflora ke flower-heads
 * ke liye) — 4 curve wala blob, `bumps` se thoda organic banaya.
 */
export function petalBlob({
  origin,
  radius,
  bumps = 6,
  irregularity = 0.12,
  seed = 0,
}: {
  origin: Point;
  radius: number;
  bumps?: number;
  irregularity?: number;
  seed?: number;
}): string {
  const pts: Point[] = [];
  for (let i = 0; i < bumps; i++) {
    const a = (i / bumps) * Math.PI * 2;
    // Deterministic pseudo-noise (seeded) — SSR pe bhi hamesha same output
    const n = Math.sin(a * 3 + seed) * irregularity;
    const r = radius * (1 + n);
    pts.push({ x: origin.x + Math.cos(a) * r, y: origin.y + Math.sin(a) * r });
  }

  const d = pts.map((p, i) => {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const mid = { x: (prev.x + p.x) / 2, y: (prev.y + p.y) / 2 };
    return i === 0
      ? `M ${fmt(mid.x)} ${fmt(mid.y)}`
      : `Q ${fmt(prev.x)} ${fmt(prev.y)}, ${fmt(mid.x)} ${fmt(mid.y)}`;
  });
  d.push("Z");
  return d.join(" ");
}

/** Do point ke beech ek halki curve wala tana/branch */
export function stemPath(from: Point, to: Point, bow = 0.18): string {
  const mid: Point = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const normal: Point = { x: -dy, y: dx };
  const len = Math.hypot(normal.x, normal.y) || 1;
  const control: Point = {
    x: mid.x + (normal.x / len) * len * bow,
    y: mid.y + (normal.y / len) * len * bow,
  };
  return `M ${fmt(from.x)} ${fmt(from.y)} Q ${fmt(control.x)} ${fmt(control.y)}, ${fmt(to.x)} ${fmt(to.y)}`;
}

export type { Point };
