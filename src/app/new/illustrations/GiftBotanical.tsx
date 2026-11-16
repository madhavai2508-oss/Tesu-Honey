import { makeRng, rand, Q, C3, L } from "./engraving";

/**
 * Banner ke daayein kinare se uthti hui jangli phoolon ki jhaadi.
 * Style wahi jo product cards ke botanicals aur hero ka hai: patli
 * sepia lakeer, koi fill nahi, har phool thoda alag (bilkul ek jaise
 * phool "clipart" jaise lagte hain, haath ke bane nahi).
 */
function wildflowerBunch(): string {
  const rng = makeRng(6612);
  const d: string[] = [];
  const GROUND = 188;

  /* Alag-alag oonchai ke tane.
     Pehle 5 patle tane the aur phool chhote (r 6–9) — render mein
     jhaadi bahut patli/khaali lag rahi thi. Ab 8 tane aur phool bade
     (r 7–12), taaki daayein kona sach mein bhara dikhe. */
  const stems = [
    { bx: 44, tx: 28, ty: 40, r: 11, petals: 8 },
    { bx: 60, tx: 60, ty: 22, r: 9.5, petals: 7 },
    { bx: 76, tx: 94, ty: 50, r: 10, petals: 8 },
    { bx: 92, tx: 118, ty: 32, r: 8, petals: 6 },
    { bx: 30, tx: 10, ty: 68, r: 7.5, petals: 6 },
    { bx: 108, tx: 128, ty: 66, r: 7, petals: 6 },
    { bx: 68, tx: 76, ty: 62, r: 8, petals: 7 },
    { bx: 20, tx: 34, ty: 88, r: 6.5, petals: 5 },
  ];

  for (const s of stems) {
    d.push(C3(s.bx, GROUND, s.bx - 3, GROUND - 60, s.tx + 5, s.ty + 56, s.tx, s.ty));

    // Phool — petal outline
    for (let i = 0; i < s.petals; i++) {
      const a = (i / s.petals) * Math.PI * 2 + rand(rng, -0.1, 0.1);
      const pr = s.r * rand(rng, 0.85, 1.15);
      const tipX = s.tx + Math.cos(a) * pr;
      const tipY = s.ty + Math.sin(a) * pr;
      const perp = a + Math.PI / 2;
      const w = pr * 0.36;
      const mx = s.tx + Math.cos(a) * pr * 0.55;
      const my = s.ty + Math.sin(a) * pr * 0.55;
      d.push(Q(s.tx, s.ty, mx + Math.cos(perp) * w, my + Math.sin(perp) * w, tipX, tipY));
      d.push(Q(s.tx, s.ty, mx - Math.cos(perp) * w, my - Math.sin(perp) * w, tipX, tipY));
    }
    // Beech ka daana
    d.push(
      Q(s.tx - s.r * 0.2, s.ty, s.tx, s.ty - s.r * 0.34, s.tx + s.r * 0.2, s.ty) +
        Q(s.tx - s.r * 0.2, s.ty, s.tx, s.ty + s.r * 0.34, s.tx + s.r * 0.2, s.ty),
    );

    // Tane pe do chhote patte
    for (const t of [0.42, 0.66]) {
      const lx = s.bx + (s.tx - s.bx) * t;
      const ly = GROUND + (s.ty - GROUND) * t;
      const side = rng() > 0.5 ? 1 : -1;
      const len = rand(rng, 12, 20);
      d.push(Q(lx, ly, lx + side * len * 0.6, ly - len * 0.15, lx + side * len, ly - len * 0.5));
      d.push(Q(lx, ly, lx + side * len * 0.5, ly + len * 0.25, lx + side * len, ly - len * 0.5));
    }
  }

  // Kaliyaan
  for (const [bx, tx, ty] of [
    [52, 46, 62],
    [84, 104, 76],
  ] as Array<[number, number, number]>) {
    d.push(C3(bx, GROUND, bx, GROUND - 40, tx + 3, ty + 32, tx, ty));
    d.push(Q(tx - 3, ty + 4, tx, ty - 6, tx + 3, ty + 4));
    d.push(Q(tx - 3, ty + 4, tx, ty + 2, tx + 3, ty + 4));
  }

  // Zameen ki ghaas
  for (let i = 0; i < 40; i++) {
    const gx = rand(rng, 4, 132);
    const h = rand(rng, 8, 22);
    const lean = rand(rng, -5, 5);
    d.push(Q(gx, GROUND, gx + lean * 0.4, GROUND - h * 0.6, gx + lean, GROUND - h));
  }

  // Halki zameen ki lakeer
  d.push(Q(0, GROUND, 66, GROUND - 3, 136, GROUND));

  return d.join("");
}

/** Do-teen chhoti titliyaan — micro detail, dhyan khinchne ke liye nahi */
function butterflies(): string {
  const d: string[] = [];
  const spots: Array<[number, number, number]> = [
    [102, 16, 1],
    [24, 30, 0.82],
    [78, 8, 0.7],
  ];
  for (const [x, y, s] of spots) {
    // Do pankh
    d.push(Q(x, y, x - 6 * s, y - 6 * s, x - 7 * s, y - 1 * s));
    d.push(Q(x, y, x - 6 * s, y + 3 * s, x - 7 * s, y - 1 * s));
    d.push(Q(x, y, x + 6 * s, y - 6 * s, x + 7 * s, y - 1 * s));
    d.push(Q(x, y, x + 6 * s, y + 3 * s, x + 7 * s, y - 1 * s));
    // Dhad + antenna
    d.push(L(x, y - 2 * s, x, y + 3 * s));
    d.push(L(x, y - 2 * s, x - 2 * s, y - 5 * s));
    d.push(L(x, y - 2 * s, x + 2 * s, y - 5 * s));
  }
  return d.join("");
}

export function GiftBotanical({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 136 190"
      className={className}
      fill="none"
      stroke="var(--dn-line)"
      strokeWidth={0.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={wildflowerBunch()} />
      <g strokeWidth={0.65} opacity={0.8}>
        <path d={butterflies()} />
      </g>
    </svg>
  );
}
