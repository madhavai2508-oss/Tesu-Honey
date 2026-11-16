import { makeRng, rand, Q, L, poly } from "./engraving";

/**
 * Footer ka bada hissa — paramparik lakdi ka bee-box (apiary hive),
 * uske aas-paas ghaas/phool, aur ek chhoti madhumakhi.
 *
 * Ye "icon" nahi hai — footer ka ek asli visual feature hai, isliye
 * ismein dhaanche ki detail hai: dhalwan chhat, upar-neeche do
 * hisse, framing, entrance ki jhiri, aur lakdi ka daana (grain).
 */

const GROUND = 168;

function hive(): string {
  const rng = makeRng(8821);
  const d: string[] = [];

  const cx = 96;
  const w = 84;
  const left = cx - w / 2;
  const right = cx + w / 2;

  // ---- Chhat — dhalwan, dono taraf overhang
  const roofEave = 62;
  const roofPeak = 40;
  d.push(poly([[left - 11, roofEave], [cx, roofPeak], [right + 11, roofEave]]));
  d.push(L(left - 11, roofEave, right + 11, roofEave));
  d.push(L(left - 9, roofEave + 5, right + 9, roofEave + 5));
  // Chhat ke takhte
  for (let i = 1; i < 7; i++) {
    const t = i / 7;
    const sx = left - 11 + (w + 22) * t;
    const dist = Math.abs(sx - cx) / (w / 2 + 11);
    const sy = roofPeak + (roofEave - roofPeak) * dist;
    d.push(L(sx, sy + 1, sx, roofEave));
  }

  // ---- Upar ka box (super)
  const box1Top = roofEave + 5;
  const box1Bot = box1Top + 34;
  d.push(poly([[left, box1Top], [right, box1Top], [right, box1Bot], [left, box1Bot], [left, box1Top]]));
  // Kinare ki patti
  d.push(L(left, box1Top + 5, right, box1Top + 5));
  d.push(L(left, box1Bot - 5, right, box1Bot - 5));

  // ---- Neeche ka box (brood)
  const box2Top = box1Bot + 3;
  const box2Bot = box2Top + 40;
  d.push(poly([[left, box2Top], [right, box2Top], [right, box2Bot], [left, box2Bot], [left, box2Top]]));
  d.push(L(left, box2Top + 5, right, box2Top + 5));

  // ---- Frames — vertical lakeerein dono box mein
  for (let i = 1; i < 6; i++) {
    const fx = left + (w / 6) * i;
    d.push(L(fx, box1Top + 6, fx, box1Bot - 6));
    d.push(L(fx, box2Top + 6, fx, box2Bot - 12));
  }

  // ---- Entrance — neeche ki jhiri + landing board
  d.push(poly([[left + 14, box2Bot - 9], [right - 14, box2Bot - 9], [right - 14, box2Bot - 4], [left + 14, box2Bot - 4], [left + 14, box2Bot - 9]]));
  d.push(L(left + 8, box2Bot, right - 8, box2Bot));
  d.push(Q(left + 8, box2Bot, cx, box2Bot + 5, right - 8, box2Bot));

  // ---- Stand — do chhoti taangein
  d.push(L(left + 8, box2Bot, left + 6, GROUND));
  d.push(L(right - 8, box2Bot, right - 6, GROUND));
  d.push(L(left + 6, GROUND, right - 6, GROUND));

  // ---- Lakdi ka daana (grain) — halka, sirf ishaara
  for (let i = 0; i < 26; i++) {
    const gx = rand(rng, left + 3, right - 3);
    const gy = rand(rng, box1Top + 8, box2Bot - 14);
    const len = rand(rng, 4, 11);
    d.push(Q(gx, gy, gx + len * 0.5, gy + rand(rng, -0.6, 0.6), gx + len, gy));
  }

  return d.join("");
}

/** Hive ke aas-paas ki ghaas, phool aur chhote patthar */
function vegetation(): string {
  const rng = makeRng(9931);
  const d: string[] = [];

  // Ghaas ke guchhe
  for (let i = 0; i < 30; i++) {
    const gx = rand(rng, 2, 196);
    // Hive ke theek neeche kam ghaas — warna dhaancha dhak jaata hai
    if (gx > 56 && gx < 138 && rng() > 0.3) continue;
    const h = rand(rng, 7, 20);
    const lean = rand(rng, -5, 5);
    d.push(Q(gx, GROUND, gx + lean * 0.4, GROUND - h * 0.6, gx + lean, GROUND - h));
  }

  // Do-teen phool wale tane
  const flowers: Array<[number, number, number]> = [
    [22, 126, 5.5],
    [172, 118, 6],
    [186, 138, 4.5],
    [10, 142, 4],
  ];
  for (const [fx, fy, r] of flowers) {
    d.push(Q(fx, GROUND, fx - 3, (GROUND + fy) / 2, fx, fy));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const perp = a + Math.PI / 2;
      const tipX = fx + Math.cos(a) * r;
      const tipY = fy + Math.sin(a) * r;
      const mx = fx + Math.cos(a) * r * 0.55;
      const my = fy + Math.sin(a) * r * 0.55;
      d.push(Q(fx, fy, mx + Math.cos(perp) * r * 0.35, my + Math.sin(perp) * r * 0.35, tipX, tipY));
      d.push(Q(fx, fy, mx - Math.cos(perp) * r * 0.35, my - Math.sin(perp) * r * 0.35, tipX, tipY));
    }
    // Patta
    d.push(Q(fx, fy + 22, fx + 9, fy + 18, fx + 12, fy + 26));
    d.push(Q(fx, fy + 22, fx + 6, fy + 27, fx + 12, fy + 26));
  }

  // Chhote patthar
  for (const [sx, sy, sw] of [[44, GROUND - 2, 7], [156, GROUND - 1, 5]] as Array<[number, number, number]>) {
    d.push(Q(sx - sw / 2, sy, sx, sy - sw * 0.7, sx + sw / 2, sy));
  }

  // Zameen
  d.push(Q(0, GROUND, 96, GROUND - 3, 200, GROUND + 1));
  d.push(Q(20, GROUND + 5, 100, GROUND + 2, 190, GROUND + 6));

  return d.join("");
}

/** Ek chhoti madhumakhi — hive ke paas udti hui */
function bee(): string {
  const d: string[] = [];
  const x = 158;
  const y = 82;
  // Pankh
  d.push(Q(x, y, x - 4, y - 5, x - 6, y - 2));
  d.push(Q(x, y, x + 4, y - 5, x + 6, y - 2));
  // Dhad + do patti
  d.push(Q(x - 4, y + 1, x, y + 5, x + 4, y + 1));
  d.push(Q(x - 4, y + 1, x, y - 2, x + 4, y + 1));
  d.push(L(x - 1, y + 0.5, x - 1, y + 4));
  d.push(L(x + 1.6, y + 0.6, x + 1.6, y + 3.6));
  // Udaan ki lakeer
  d.push(Q(x + 8, y - 4, x + 16, y - 10, x + 22, y - 6));
  return d.join("");
}

export function HiveIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 180"
      className={className}
      fill="none"
      stroke="var(--dn-line)"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <g strokeWidth={0.9}>
        <path d={hive()} />
      </g>
      <g strokeWidth={0.7} opacity={0.8}>
        <path d={vegetation()} />
      </g>
      <g strokeWidth={0.65} opacity={0.85}>
        <path d={bee()} />
      </g>
    </svg>
  );
}
