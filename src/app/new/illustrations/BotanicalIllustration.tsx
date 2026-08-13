import { makeRng, rand, Q, C3, L, r2, type Rng } from "./engraving";

/**
 * ─────────────────────────────────────────────────────────────
 *  BOTANICAL SPECIMENS — har honey ke liye alag paudha
 * ─────────────────────────────────────────────────────────────
 *  Style hero ke bade rural drishya se milta-julta hai: patli sepia
 *  lakeerein, koi fill nahi, thodi tedhi-medhi organic curves. Ye
 *  chhote "icons" nahi hain — ye 19th-century botanical journal wale
 *  specimen drawings hain, jo jar ke peeche se ugte hue lagte hain.
 *
 *  Chaaron ka apna alag silhouette hai — ek hi phool ghuma ke chaar
 *  baar use NAHI kiya (brief ka saaf niyam):
 *    tulsi      → seedha tana, opposite patton ke jode, upar manjari
 *    acacia     → mudhi hui patli daali, bipinnate leaflets, puff phool
 *    wildflower → kai tane, daisy jaise phool, kaliyaan — sabse bhara
 *    barseem    → clover: teen-patti (trifoliate) + gol phool ka sir
 *
 *  Sab seeded hain (`makeRng`) aur coordinates round hote hain, isliye
 *  server/client dono pe bilkul same — koi hydration mismatch nahi.
 */

export type BotanicalType = "tulsi" | "acacia" | "wildflower" | "barseem";

/**
 * Ek patta — do kinare + beech ki nas + kuch chhoti nasein.
 * `angle` 0 = seedha upar (hero ke `leafPath` jaisa hi convention).
 */
function leaf(
  rng: Rng,
  x: number,
  y: number,
  angleDeg: number,
  len: number,
  wid: number,
  veins = 3,
): string {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  const ex = x + Math.cos(a) * len;
  const ey = y + Math.sin(a) * len;
  const perp = a + Math.PI / 2;
  const mx = (x + ex) / 2;
  const my = (y + ey) / 2;
  // Dono kinare thode alag chaudai ke — bilkul symmetric patta
  // "vector clipart" jaisa lagta hai, haath se bana hua nahi
  const w1 = wid * rand(rng, 0.9, 1.12);
  const w2 = wid * rand(rng, 0.88, 1.1);

  const d = [
    Q(x, y, mx + Math.cos(perp) * w1, my + Math.sin(perp) * w1, ex, ey),
    Q(x, y, mx - Math.cos(perp) * w2, my - Math.sin(perp) * w2, ex, ey),
    Q(x, y, mx, my, ex, ey), // midrib
  ];

  for (let i = 1; i <= veins; i++) {
    const t = i / (veins + 1);
    const vx = x + (ex - x) * t;
    const vy = y + (ey - y) * t;
    const spread = wid * Math.sin(Math.PI * t) * 0.72;
    const back = 0.18; // nas thodi peeche ki taraf jhukti hai
    d.push(
      L(
        vx,
        vy,
        vx + Math.cos(perp) * spread - Math.cos(a) * spread * back,
        vy + Math.sin(perp) * spread - Math.sin(a) * spread * back,
      ),
    );
    d.push(
      L(
        vx,
        vy,
        vx - Math.cos(perp) * spread - Math.cos(a) * spread * back,
        vy - Math.sin(perp) * spread - Math.sin(a) * spread * back,
      ),
    );
  }
  return d.join("");
}

/** Gol phool — petal outline + beech ka daana */
function daisy(rng: Rng, cx: number, cy: number, r: number, petals: number): string {
  const d: string[] = [];
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2 + rand(rng, -0.08, 0.08);
    const pr = r * rand(rng, 0.86, 1.14); // har petal thoda alag
    const tipX = cx + Math.cos(a) * pr;
    const tipY = cy + Math.sin(a) * pr;
    const perp = a + Math.PI / 2;
    const w = pr * 0.34;
    const mx = cx + Math.cos(a) * pr * 0.55;
    const my = cy + Math.sin(a) * pr * 0.55;
    d.push(Q(cx, cy, mx + Math.cos(perp) * w, my + Math.sin(perp) * w, tipX, tipY));
    d.push(Q(cx, cy, mx - Math.cos(perp) * w, my - Math.sin(perp) * w, tipX, tipY));
  }
  // Beech ka daana — chhote dots
  const cr = r * 0.2;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    d.push(L(cx + Math.cos(a) * cr, cy + Math.sin(a) * cr, cx + Math.cos(a) * cr + 0.3, cy + Math.sin(a) * cr));
  }
  d.push(
    Q(cx - cr, cy, cx, cy - cr * 1.6, cx + cr, cy) + Q(cx - cr, cy, cx, cy + cr * 1.6, cx + cr, cy),
  );
  return d.join("");
}

/* ═══════════════ TULSI — holy basil ═══════════════ */
function tulsi(): string {
  const rng = makeRng(2201);
  const d: string[] = [];

  // Mukhya tana — halka sa tedha, bilkul seedha nahi
  d.push(C3(66, 208, 62, 160, 61, 108, 58, 62));

  // Opposite jode — neeche bade, upar chhote (asli tulsi aisi hi hoti hai)
  const nodes = [
    { y: 186, len: 40, wid: 15, spread: 46 },
    { y: 156, len: 36, wid: 13.5, spread: 44 },
    { y: 128, len: 31, wid: 11.5, spread: 42 },
    { y: 102, len: 25, wid: 9, spread: 40 },
    { y: 80, len: 19, wid: 7, spread: 38 },
  ];
  for (const n of nodes) {
    const sx = 66 - (208 - n.y) * 0.038; // tane ki curve ke saath
    d.push(leaf(rng, sx, n.y, -n.spread - rand(rng, -6, 6), n.len, n.wid, 3));
    d.push(leaf(rng, sx, n.y - 3, n.spread + rand(rng, -6, 6), n.len * 0.95, n.wid * 0.95, 3));
    // Patton ke chhote danthal
    d.push(L(sx, n.y, sx - 5, n.y - 3));
    d.push(L(sx, n.y - 3, sx + 5, n.y - 5));
  }

  // Manjari — phool ki spike, chhote whorl mein
  const spikeTop = 18;
  d.push(L(58, 62, 56, spikeTop));
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const y = 62 - (62 - spikeTop) * t;
    const x = 58 - t * 2;
    const w = 6.5 * (1 - t * 0.55);
    // Har whorl — dono taraf chhoti kaliyaan
    d.push(Q(x, y, x - w * 0.7, y - 1.5, x - w, y - 3.5));
    d.push(Q(x, y, x + w * 0.7, y - 1.5, x + w, y - 3.5));
    d.push(L(x - w, y - 3.5, x - w - 1.4, y - 4.6));
    d.push(L(x + w, y - 3.5, x + w + 1.4, y - 4.6));
  }

  return d.join("");
}

/* ═══════════════ ACACIA — feathery branch ═══════════════ */
function acacia(): string {
  const rng = makeRng(3302);
  const d: string[] = [];

  // Ek lambi mudhi hui daali — neeche-daayein se upar-baayein
  d.push(C3(104, 206, 88, 158, 78, 104, 62, 40));

  // Compound (bipinnate) patte — har node pe ek rachis, uspe chhote leaflets ke jode
  const nodes = [
    { t: 0.14, len: 40, dir: -1 },
    { t: 0.3, len: 44, dir: 1 },
    { t: 0.45, len: 38, dir: -1 },
    { t: 0.6, len: 34, dir: 1 },
    { t: 0.74, len: 28, dir: -1 },
    { t: 0.86, len: 22, dir: 1 },
  ];

  // Daali ke saath koi point — cubic ka approx
  const branchAt = (t: number) => {
    const mt = 1 - t;
    const x =
      mt * mt * mt * 104 + 3 * mt * mt * t * 88 + 3 * mt * t * t * 78 + t * t * t * 62;
    const y =
      mt * mt * mt * 206 + 3 * mt * mt * t * 158 + 3 * mt * t * t * 104 + t * t * t * 40;
    return { x: r2(x), y: r2(y) };
  };

  for (const n of nodes) {
    const p = branchAt(n.t);
    const a = (-28 * n.dir - 76) * (Math.PI / 180);
    const ex = p.x + Math.cos(a) * n.len * n.dir * -1;
    const ey = p.y + Math.sin(a) * n.len;
    // Rachis
    d.push(Q(p.x, p.y, (p.x + ex) / 2 + 3 * n.dir, (p.y + ey) / 2 + 2, ex, ey));

    /* Leaflets — rachis ke dono taraf chhoti ovals.
       PEHLE ye har leaflet ko DO curves se banata tha (ek band shape),
       aur 8 jode × 2 taraf × 2 curve = 32 curves per node. Itni saari
       chhoti band shapes paas-paas mein ek jhaadu/caterpillar jaisi
       gadbad ban gayi thi. Ab har leaflet EK hi halki curve hai —
       feathery acacia patti asal mein aisi hi padhi jaati hai, aur
       lakeerein aadhi ho gayi to shape saaf dikhta hai. */
    const pairs = 7;
    const rachisAngle = Math.atan2(ey - p.y, ex - p.x);
    const perp = rachisAngle + Math.PI / 2;
    for (let i = 1; i <= pairs; i++) {
      const t = i / (pairs + 0.5);
      const lx = p.x + (ex - p.x) * t;
      const ly = p.y + (ey - p.y) * t;
      // Sire ki taraf chhoti hoti hui
      const size = 6.4 * (1 - t * 0.45) * rand(rng, 0.88, 1.12);
      for (const side of [1, -1]) {
        // Leaflet thoda aage ki taraf jhuki hui (bilkul 90° pe nahi)
        const a = perp * side === perp ? perp : perp;
        const tipX = lx + Math.cos(perp) * size * side + Math.cos(rachisAngle) * size * 0.35;
        const tipY = ly + Math.sin(perp) * size * side + Math.sin(rachisAngle) * size * 0.35;
        const cx2 = lx + Math.cos(perp) * size * 0.55 * side;
        const cy2 = ly + Math.sin(perp) * size * 0.55 * side;
        d.push(Q(lx, ly, cx2, cy2, tipX, tipY));
        void a;
      }
    }
  }

  // Wattle puff phool — line-art mein: gol outline + radiating chhoti lakeerein
  const puffs = [
    { x: 70, y: 52, r: 8 },
    { x: 84, y: 96, r: 6.5 },
    { x: 96, y: 150, r: 7 },
  ];
  for (const p of puffs) {
    const pts: string[] = [];
    for (let a = 0; a < Math.PI * 2; a += 0.5) {
      const rr = p.r * rand(rng, 0.9, 1.1);
      const nx = p.x + Math.cos(a) * rr;
      const ny = p.y + Math.sin(a) * rr;
      const nx2 = p.x + Math.cos(a + 0.5) * rr;
      const ny2 = p.y + Math.sin(a + 0.5) * rr;
      pts.push(Q(nx, ny, p.x + Math.cos(a + 0.25) * rr * 1.2, p.y + Math.sin(a + 0.25) * rr * 1.2, nx2, ny2));
    }
    d.push(pts.join(""));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      d.push(L(p.x + Math.cos(a) * p.r * 0.5, p.y + Math.sin(a) * p.r * 0.5, p.x + Math.cos(a) * p.r * 1.05, p.y + Math.sin(a) * p.r * 1.05));
    }
  }

  return d.join("");
}

/* ═══════════════ WILDFLOWER — multifloral, sabse bhara ═══════════════ */
function wildflower(): string {
  const rng = makeRng(4403);
  const d: string[] = [];

  // Kai tane, alag-alag oonchai ke — "multi" ka matlab yahi hai
  const stems = [
    { bx: 58, by: 208, tx: 44, ty: 54, r: 12, petals: 8 },
    { bx: 66, by: 208, tx: 74, ty: 28, r: 10.5, petals: 7 },
    { bx: 74, by: 208, tx: 96, ty: 74, r: 9.5, petals: 8 },
    { bx: 62, by: 208, tx: 26, ty: 96, r: 8, petals: 6 },
  ];

  for (const s of stems) {
    d.push(C3(s.bx, s.by, s.bx - 2, s.by - 60, s.tx + 4, s.ty + 60, s.tx, s.ty));
    d.push(daisy(rng, s.tx, s.ty, s.r, s.petals));
  }

  // Kaliyaan — abhi khuli nahi
  const buds: Array<[number, number, number, number]> = [
    [62, 208, 84, 108],
    [66, 208, 34, 132],
  ];
  for (const [bx, by, tx, ty] of buds) {
    d.push(C3(bx, by, bx, by - 40, tx + 3, ty + 34, tx, ty));
    // Band kali — do curve
    d.push(Q(tx - 3.4, ty + 5, tx, ty - 7, tx + 3.4, ty + 5));
    d.push(Q(tx - 3.4, ty + 5, tx, ty + 2, tx + 3.4, ty + 5));
    d.push(L(tx - 2, ty + 4.5, tx - 3, ty + 8));
    d.push(L(tx + 2, ty + 4.5, tx + 3, ty + 8));
  }

  // Neeche ke patte
  d.push(leaf(rng, 60, 190, -58, 30, 10, 2));
  d.push(leaf(rng, 68, 178, 62, 26, 9, 2));
  d.push(leaf(rng, 62, 160, -70, 22, 7.5, 2));
  d.push(leaf(rng, 70, 148, 74, 19, 6.5, 2));

  return d.join("");
}

/* ═══════════════ BARSEEM — clover ═══════════════ */
function barseem(): string {
  // Yahan top-level rng ki zaroorat nahi — clover ke phool ka sir
  // (`head`) apna alag seeded rng banata hai, aur trefoil patte
  // fixed geometry pe hain.
  const d: string[] = [];

  // Teen tane
  const stems = [
    { bx: 60, by: 208, tx: 52, ty: 60 },
    { bx: 68, by: 208, tx: 82, ty: 86 },
    { bx: 64, by: 208, tx: 34, ty: 110 },
  ];
  for (const s of stems) {
    d.push(C3(s.bx, s.by, s.bx - 3, s.by - 56, s.tx + 5, s.ty + 50, s.tx, s.ty));
  }

  /* Clover ka gol phool ka sir — bahut saare chhote florets.
     Line-art mein har floret ek chhoti oval hai, kendra se bahar
     ki taraf. Bhara hua nahi — kinare dikhte hain. */
  const head = (cx: number, cy: number, r: number, seed: number) => {
    const hr = makeRng(seed);
    const out: string[] = [];
    for (let ring = 0; ring < 3; ring++) {
      const rr = r * (0.42 + ring * 0.29);
      const count = 7 + ring * 5;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ring * 0.4;
        const fx = cx + Math.cos(a) * rr;
        const fy = cy + Math.sin(a) * rr * 0.92;
        const fl = r * 0.3 * rand(hr, 0.8, 1.2);
        const perp = a + Math.PI / 2;
        const tipX = fx + Math.cos(a) * fl;
        const tipY = fy + Math.sin(a) * fl;
        out.push(Q(fx, fy, fx + Math.cos(perp) * fl * 0.5 + Math.cos(a) * fl * 0.5, fy + Math.sin(perp) * fl * 0.5 + Math.sin(a) * fl * 0.5, tipX, tipY));
        out.push(Q(fx, fy, fx - Math.cos(perp) * fl * 0.5 + Math.cos(a) * fl * 0.5, fy - Math.sin(perp) * fl * 0.5 + Math.sin(a) * fl * 0.5, tipX, tipY));
      }
    }
    return out.join("");
  };

  d.push(head(52, 60, 13, 91));
  d.push(head(82, 86, 11, 92));
  d.push(head(34, 110, 9.5, 93));

  /* Trifoliate patte — teen gol leaflets ek hi jagah se.
     Yahi clover ki asli pehchaan hai. */
  const trefoil = (cx: number, cy: number, size: number, rot: number) => {
    const out: string[] = [];
    for (const off of [0, 118, 242]) {
      const ang = rot + off;
      const a = ((ang - 90) * Math.PI) / 180;
      const ex = cx + Math.cos(a) * size;
      const ey = cy + Math.sin(a) * size;
      const perp = a + Math.PI / 2;
      const w = size * 0.62;
      const mx = cx + Math.cos(a) * size * 0.6;
      const my = cy + Math.sin(a) * size * 0.6;
      // Leaflet — chaudi gol, sire pe halka khaancha
      out.push(Q(cx, cy, mx + Math.cos(perp) * w, my + Math.sin(perp) * w, ex, ey));
      out.push(Q(cx, cy, mx - Math.cos(perp) * w, my - Math.sin(perp) * w, ex, ey));
      // Beech ki nas + clover ka halka "V" nishaan
      out.push(L(cx, cy, ex, ey));
      const nx = cx + Math.cos(a) * size * 0.52;
      const ny = cy + Math.sin(a) * size * 0.52;
      out.push(Q(nx + Math.cos(perp) * w * 0.5, ny + Math.sin(perp) * w * 0.5, nx, ny, nx - Math.cos(perp) * w * 0.5, ny - Math.sin(perp) * w * 0.5));
    }
    return out.join("");
  };

  d.push(trefoil(58, 150, 13, 12));
  d.push(trefoil(80, 172, 11, -22));
  d.push(trefoil(44, 182, 10, 40));
  // Patton ke danthal
  d.push(L(62, 200, 58, 156));
  d.push(L(66, 202, 80, 178));
  d.push(L(60, 204, 46, 188));

  return d.join("");
}

const SPECIMENS: Record<BotanicalType, () => string> = {
  tulsi,
  acacia,
  wildflower,
  barseem,
};

export function BotanicalIllustration({
  type,
  className,
}: {
  type: BotanicalType;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 130 215"
      className={className}
      fill="none"
      stroke="var(--dn-line)"
      strokeWidth={0.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={SPECIMENS[type]()} />
    </svg>
  );
}
