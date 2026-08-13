import { makeRng, rand, Q, L, poly, hatch } from "../engraving";

const GROUND_Y = 348;

/** Door ki pahaadiyaan — bahut halki, sirf ishaara */
export function hills() {
  const rng = makeRng(77);
  const d: string[] = [];

  const ridge = (startX: number, endX: number, baseY: number, peaks: number, amp: number) => {
    const pts: Array<[number, number]> = [];
    const steps = peaks * 8;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = startX + (endX - startX) * t;
      const y =
        baseY -
        Math.abs(Math.sin(t * Math.PI * peaks)) * amp -
        Math.sin(t * Math.PI * peaks * 2.7) * amp * 0.18;
      pts.push([x, y]);
    }
    return poly(pts);
  };

  d.push(ridge(-10, 420, 316, 2.2, 30));
  d.push(ridge(120, 560, 320, 1.8, 22));
  d.push(ridge(640, 1010, 314, 2.4, 26));

  // Halki si hatching sirf ek pahaadi ki dhalaan pe
  d.push(
    hatch({
      rng,
      x: 660,
      y: 296,
      w: 120,
      h: 20,
      angle: 1.15,
      spacing: 4.2,
      jitter: 0.5,
      broken: 0.5,
    }),
  );

  return d.join("");
}

/**
 * Gaon ke ghar — ek katar mein, chhote (door ka ehsaas dene ke liye).
 * Har ghar: dhalwan chhat + deewar + darwaza + khidki, thodi hatching.
 */
export function villageHouses() {
  const rng = makeRng(2024);
  const d: string[] = [];

  const houses = [
    { x: 432, w: 46, h: 26 },
    { x: 486, w: 40, h: 23 },
    { x: 534, w: 52, h: 28 },
    { x: 594, w: 38, h: 22 },
    { x: 640, w: 44, h: 25 },
    { x: 692, w: 34, h: 20 },
  ];

  for (const h of houses) {
    const baseY = GROUND_Y - 2;
    const topY = baseY - h.h;
    const roofPeak = topY - h.h * 0.55;
    const overhang = 4;

    // Deewar
    d.push(L(h.x, baseY, h.x, topY));
    d.push(L(h.x + h.w, baseY, h.x + h.w, topY));
    d.push(L(h.x, baseY, h.x + h.w, baseY));

    // Chhat — dhalwan, dono taraf overhang
    d.push(
      poly([
        [h.x - overhang, topY],
        [h.x + h.w / 2, roofPeak],
        [h.x + h.w + overhang, topY],
      ]),
    );
    d.push(L(h.x - overhang, topY, h.x + h.w + overhang, topY));

    // Chhat ki hatching — dhalaan ke saath
    const rn = Math.floor(h.w / 3.4);
    for (let i = 0; i < rn; i++) {
      const t = i / rn;
      const sx = h.x - overhang + (h.w + overhang * 2) * t;
      const peakDist = Math.abs(sx - (h.x + h.w / 2)) / (h.w / 2);
      const sy = roofPeak + (topY - roofPeak) * peakDist;
      d.push(L(sx, sy + 0.6, sx + rand(rng, -1.2, 1.2), topY));
    }

    // Darwaza
    const dw = h.w * 0.22;
    const dx = h.x + h.w / 2 - dw / 2;
    d.push(poly([[dx, baseY], [dx, baseY - h.h * 0.6], [dx + dw, baseY - h.h * 0.6], [dx + dw, baseY]]));

    // Khidki — har ghar mein nahi, taaki dohraav na lage
    if (rng() > 0.4) {
      const wx = h.x + h.w * 0.16;
      const wy = baseY - h.h * 0.62;
      d.push(poly([[wx, wy], [wx + 5, wy], [wx + 5, wy + 5], [wx, wy + 5], [wx, wy]]));
    }

    // Deewar pe halki hatching — sirf ek taraf, roshni ka ehsaas
    d.push(
      hatch({
        rng,
        x: h.x + h.w * 0.62,
        y: topY + 2,
        w: h.w * 0.34,
        h: h.h - 3,
        angle: 1.4,
        spacing: 2.4,
        jitter: 0.35,
        broken: 0.4,
      }),
    );
  }

  return d.join("");
}

/**
 * Mandir — shikhar (tapered tower), kalash + jhanda, arch wala
 * darwaza, aage porch aur stambh. Scene ka sabse ooncha dhaancha.
 */
export function temple() {
  const rng = makeRng(5150);
  const d: string[] = [];

  const cx = 742;
  const baseY = GROUND_Y - 2;
  const bodyW = 46;
  const bodyH = 30;
  const bodyTop = baseY - bodyH;

  // Neeche ka chabutra
  d.push(poly([[cx - bodyW / 2 - 8, baseY], [cx + bodyW / 2 + 8, baseY]]));
  d.push(poly([[cx - bodyW / 2 - 6, baseY - 4], [cx + bodyW / 2 + 6, baseY - 4]]));

  // Mukhya deewarein
  d.push(L(cx - bodyW / 2, baseY, cx - bodyW / 2, bodyTop));
  d.push(L(cx + bodyW / 2, baseY, cx + bodyW / 2, bodyTop));
  d.push(L(cx - bodyW / 2, bodyTop, cx + bodyW / 2, bodyTop));

  // Shikhar — tapered, kai tier
  const spireBase = bodyTop;
  const spireTop = spireBase - 62;
  const halfBase = bodyW / 2 - 3;
  d.push(Q(cx - halfBase, spireBase, cx - halfBase * 0.5, spireBase - 34, cx - 5, spireTop));
  d.push(Q(cx + halfBase, spireBase, cx + halfBase * 0.5, spireBase - 34, cx + 5, spireTop));

  // Shikhar ki horizontal pattiyaan (tiers)
  const tiers = 7;
  for (let i = 1; i <= tiers; i++) {
    const t = i / (tiers + 1);
    const y = spireBase - (spireBase - spireTop) * t;
    const w = halfBase * (1 - t * 0.82);
    d.push(L(cx - w, y, cx + w, y));
    // Har tier ke andar chhoti vertical lakeerein — nakkashi ka ishaara
    const n = Math.max(2, Math.floor(w / 3));
    for (let k = 0; k < n; k++) {
      const kx = cx - w + ((w * 2) / n) * (k + 0.5);
      d.push(L(kx, y, kx, y + (spireBase - spireTop) / (tiers + 1) * 0.5));
    }
  }

  // Kalash + jhanda
  d.push(L(cx, spireTop, cx, spireTop - 8));
  d.push(Q(cx - 3, spireTop - 8, cx, spireTop - 12, cx + 3, spireTop - 8));
  d.push(L(cx, spireTop - 12, cx, spireTop - 24));
  d.push(poly([[cx, spireTop - 24], [cx + 13, spireTop - 20], [cx, spireTop - 16]]));

  // Arch wala darwaza
  const dw = 13;
  const dh = 19;
  d.push(L(cx - dw / 2, baseY, cx - dw / 2, baseY - dh + 6));
  d.push(L(cx + dw / 2, baseY, cx + dw / 2, baseY - dh + 6));
  d.push(Q(cx - dw / 2, baseY - dh + 6, cx, baseY - dh - 4, cx + dw / 2, baseY - dh + 6));
  // Darwaze ke andar gehri hatching — andhera
  d.push(
    hatch({ rng, x: cx - dw / 2 + 1, y: baseY - dh + 4, w: dw - 2, h: dh - 5, angle: 1.4, spacing: 1.5, jitter: 0.25 }),
  );

  // Porch — chhat + do stambh
  const porchY = baseY - 15;
  d.push(L(cx - bodyW / 2 - 12, porchY, cx + bodyW / 2 + 12, porchY));
  d.push(L(cx - bodyW / 2 - 12, porchY + 2, cx + bodyW / 2 + 12, porchY + 2));
  for (const px of [cx - bodyW / 2 - 8, cx + bodyW / 2 + 8]) {
    d.push(L(px, porchY + 2, px, baseY));
    d.push(L(px + 2.5, porchY + 2, px + 2.5, baseY));
  }

  // Deewar ki hatching
  d.push(
    hatch({
      rng,
      x: cx + 8,
      y: bodyTop + 2,
      w: bodyW / 2 - 10,
      h: bodyH - 16,
      angle: 1.4,
      spacing: 2.2,
      jitter: 0.3,
      broken: 0.3,
    }),
  );

  return d.join("");
}

/** Aakash mein kuch parindey — sirf daayein taraf, halke */
export function birds() {
  const rng = makeRng(646);
  const d: string[] = [];
  const spots: Array<[number, number, number]> = [
    [846, 96, 7],
    [872, 110, 5.5],
    [900, 88, 6],
    [922, 116, 4.5],
    [864, 132, 5],
  ];
  for (const [x, y, s] of spots) {
    const droop = rand(rng, 0.5, 0.9);
    d.push(Q(x - s, y, x - s * 0.4, y - s * droop, x, y - s * 0.18));
    d.push(Q(x, y - s * 0.18, x + s * 0.4, y - s * droop, x + s, y));
  }
  return d.join("");
}

export const VILLAGE_GROUND_Y = GROUND_Y;
