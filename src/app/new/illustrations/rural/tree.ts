import {
  makeRng,
  rand,
  Q,
  C3,
  L,
  type Blob,
  blobOutline,
  pointsInBlobs,
  leafTick,
  hatch,
  r2,
} from "../engraving";

/**
 * Gaon ka bada peepal-jaisa ped — poore scene ka sabse bada visual
 * anchor. Reference mein ye upar-baayein/beech mein hai aur canopy
 * chaudi phaili hui hai.
 *
 * Banawat ke 5 layer (peeche se aage):
 *   1. canopy ka scalloped kinara  (blobOutline)
 *   2. andar ki shakhaayein         (canopy ke andar dikhti hain)
 *   3. ~850 patte                   (leafTick, guchhon mein)
 *   4. teen milte hue tane          (tapered outlines)
 *   5. bark hatching + jadein
 */

/** Canopy ka aakar — circles ka union, isliye kinara organic banta hai */
const CANOPY: Blob[] = [
  { x: 470, y: 186, r: 96 },
  { x: 378, y: 202, r: 78 },
  { x: 562, y: 196, r: 84 },
  { x: 318, y: 228, r: 57 },
  { x: 622, y: 222, r: 56 },
  { x: 430, y: 138, r: 63 },
  { x: 522, y: 144, r: 58 },
  { x: 470, y: 252, r: 70 },
  { x: 392, y: 262, r: 49 },
  { x: 552, y: 256, r: 52 },
  { x: 348, y: 172, r: 44 },
  { x: 596, y: 166, r: 42 },
];

const TRUNK_BASE_Y = 348;

export function treeCanopyOutline() {
  const rng = makeRng(1207);
  return blobOutline(rng, CANOPY, 0.085);
}

/** Patte — guchhon mein, taaki density natural lage (ek-saman nahi) */
export function treeFoliage() {
  const rng = makeRng(4801);
  const d: string[] = [];

  // Guchhe ke centre, phir har centre ke aas-paas kuch patte
  const clusters = pointsInBlobs(rng, CANOPY, 190);
  for (const [cx, cy] of clusters) {
    const n = Math.floor(rand(rng, 3, 7));
    for (let i = 0; i < n; i++) {
      const ox = cx + rand(rng, -9, 9);
      const oy = cy + rand(rng, -9, 9);
      d.push(leafTick(rng, ox, oy, rand(rng, 2.6, 5.2)));
    }
  }

  // Kinare ke paas thodi extra density — engraving mein bahar ki taraf
  // patte ghane dikhte hain, beech mein thodi jagah rehti hai
  for (const b of CANOPY) {
    const ring = Math.floor(b.r * 0.85);
    for (let i = 0; i < ring; i++) {
      const a = rand(rng, 0, Math.PI * 2);
      const rr = b.r * rand(rng, 0.82, 1.0);
      const x = b.x + Math.cos(a) * rr;
      const y = b.y + Math.sin(a) * rr;
      d.push(leafTick(rng, x, y, rand(rng, 2.4, 4.4)));
    }
  }

  return d.join("");
}

/** Canopy ke andar dikhne wali shakhaayein */
export function treeBranches() {
  const rng = makeRng(911);
  const d: string[] = [];
  const forkY = 250;

  const mains: Array<[number, number, number, number]> = [
    [462, forkY, 360, 190],
    [470, forkY, 424, 150],
    [476, forkY, 520, 152],
    [482, forkY, 578, 190],
    [458, forkY, 336, 232],
    [486, forkY, 606, 226],
    [468, forkY, 470, 128],
  ];

  for (const [x1, y1, x2, y2] of mains) {
    const mx = (x1 + x2) / 2 + rand(rng, -14, 14);
    const my = (y1 + y2) / 2 + rand(rng, -12, 6);
    d.push(Q(x1, y1, mx, my, x2, y2));

    // Har main branch se 2-3 chhoti shakhaayein
    const subs = Math.floor(rand(rng, 2, 4));
    for (let s = 0; s < subs; s++) {
      const t = rand(rng, 0.35, 0.85);
      const bx = x1 + (x2 - x1) * t;
      const by = y1 + (y2 - y1) * t;
      const len = rand(rng, 22, 46);
      const a = Math.atan2(y2 - y1, x2 - x1) + rand(rng, -0.9, 0.9);
      const ex = bx + Math.cos(a) * len;
      const ey = by + Math.sin(a) * len;
      d.push(Q(bx, by, (bx + ex) / 2 + rand(rng, -6, 6), (by + ey) / 2 + rand(rng, -6, 6), ex, ey));
    }
  }

  return d.join("");
}

/**
 * Teen tane jo neeche jaakar milte hain — reference mein bhi ek
 * mota multi-trunk ped hai, patla single pole nahi.
 */
/* Har trunk: [topX, topW, baseX, baseW]
   Pehle ye kaafi patle the (26/18/19 base) — render mein "vishaal
   ped" ke neeche patli si dandi lag rahi thi. Canopy 350px chaudi
   hai, uske hisaab se tana bhi mota hona chahiye.

   Ye list `treeBark()` bhi use karta hai, taaki chhaal ki hatching
   theek tane ke ANDAR rahe — dekho wahan ka comment. */
const TRUNKS: Array<[number, number, number, number]> = [
  [468, 26, 452, 44],
  [440, 18, 416, 30],
  [498, 19, 518, 32],
];
const TRUNK_TOP_Y = 250;

export function treeTrunks() {
  const d: string[] = [];
  const trunks = TRUNKS;

  for (const [topX, topW, baseX, baseW] of trunks) {
    const topY = 250;
    // Baayein kinara neeche jaata hai, phir daayein kinara wapas upar
    d.push(
      C3(
        topX - topW / 2,
        topY,
        topX - topW / 2 - 5,
        topY + 40,
        baseX - baseW / 2 - 3,
        TRUNK_BASE_Y - 40,
        baseX - baseW / 2,
        TRUNK_BASE_Y,
      ),
    );
    d.push(
      C3(
        topX + topW / 2,
        topY,
        topX + topW / 2 + 5,
        topY + 40,
        baseX + baseW / 2 + 3,
        TRUNK_BASE_Y - 40,
        baseX + baseW / 2,
        TRUNK_BASE_Y,
      ),
    );
  }

  return d.join("");
}

/** Chhaal ki hatching — chhoti oonchi lakeerein, tane ke andar */
export function treeBark() {
  const rng = makeRng(3355);
  const d: string[] = [];

  /* Chhaal ki hatching HAR TANE KE ANDAR.
     Pehle sab strokes ek hi center (466) se ± spread pe bikhre the,
     aur spread base pe 62 tak jaata tha — matlab lakeerein x=404 se
     528 tak, jo asli tanon se kahin zyada chaudi thi. Render mein
     tana "tana" nahi, ek dhaari-daar jharna jaisa dikh raha tha.
     Ab har tane ki apni taper (topX→baseX, topW→baseW) ke andar hi
     strokes padte hain, isliye teeno tane alag-alag padhe jaate hain. */
  for (const [topX, topW, baseX, baseW] of TRUNKS) {
    const perTrunk = 110;
    for (let i = 0; i < perTrunk; i++) {
      const t = rng();
      const y = TRUNK_TOP_Y + 3 + t * (TRUNK_BASE_Y - TRUNK_TOP_Y - 5);
      const cx = topX + (baseX - topX) * t;
      const halfW = (topW + (baseW - topW) * t) / 2;
      // 0.78 taaki lakeerein kinare ki outline ko chhue nahi
      const x = cx + rand(rng, -halfW * 0.78, halfW * 0.78);
      const len = rand(rng, 6, 17);
      const lean = rand(rng, -1.5, 1.5);
      d.push(Q(x, y, x + lean, y + len * 0.5, x + lean * 1.4, y + len));
    }
  }

  // Jadein — zameen pe nikli hui
  const roots: Array<[number, number, number, number]> = [
    [404, TRUNK_BASE_Y - 4, 366, TRUNK_BASE_Y + 8],
    [414, TRUNK_BASE_Y - 2, 386, TRUNK_BASE_Y + 12],
    [528, TRUNK_BASE_Y - 3, 566, TRUNK_BASE_Y + 9],
    [536, TRUNK_BASE_Y - 1, 582, TRUNK_BASE_Y + 6],
    [462, TRUNK_BASE_Y, 462, TRUNK_BASE_Y + 9],
  ];
  for (const [x1, y1, x2, y2] of roots) {
    d.push(Q(x1, y1, (x1 + x2) / 2, y1 + 9, x2, y2));
  }

  // Tane ke neeche halki chhaya — cross-hatch ka chhota tukda
  d.push(
    hatch({
      rng,
      x: 400,
      y: TRUNK_BASE_Y + 2,
      w: 150,
      h: 11,
      angle: 0.15,
      spacing: 2.6,
      jitter: 0.5,
      broken: 0.35,
    }),
  );

  return d.join("");
}

export const TREE_BASE_Y = TRUNK_BASE_Y;
export const treeHelpers = { r2, L };
