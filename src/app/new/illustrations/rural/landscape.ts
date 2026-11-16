import { makeRng, rand, Q, L, C3, poly, hatch, grassTuft, stipple } from "../engraving";

/**
 * Chhappar wala ghar (thatched hut) — daayein taraf. Chhat ki
 * moti pual ki parat, mitti ki deewar (negative space se banti hai,
 * bhari nahi), darwaza, khidki aur lakdi ka dhaancha.
 */
export function thatchedHut() {
  const rng = makeRng(6161);
  const d: string[] = [];

  const cx = 838;
  const baseY = 372;
  const w = 92;
  const wallH = 30;
  const wallTop = baseY - wallH;
  const eaveY = wallTop - 4;
  const peakY = eaveY - 40;

  // ---- Deewar
  d.push(L(cx - w / 2, baseY, cx - w / 2, wallTop));
  d.push(L(cx + w / 2, baseY, cx + w / 2, wallTop));
  d.push(L(cx - w / 2, baseY, cx + w / 2, baseY));

  // ---- Chhat ka bahri aakar — dono taraf jhukti hui, overhang ke saath
  const oh = 13;
  d.push(C3(cx - w / 2 - oh, eaveY, cx - w / 4, eaveY - 22, cx - 8, peakY + 4, cx, peakY));
  d.push(C3(cx + w / 2 + oh, eaveY, cx + w / 4, eaveY - 22, cx + 8, peakY + 4, cx, peakY));
  d.push(Q(cx - w / 2 - oh, eaveY, cx, eaveY + 4, cx + w / 2 + oh, eaveY));

  /* ---- Pual — sainkdon patli lakeerein, dhalaan ke saath.
     Pehle spacing 2.1 thi aur 15 rows — itni ghani ki chhat
     lagbhag kaali dikh rahi thi. Reference mein chhappar par
     roshni padti hai, wo halka bhoora hai. Ab lakeerein door-door
     (3.4) aur rows kam (11). */
  const strawRows = 11;
  for (let r = 0; r < strawRows; r++) {
    const t = r / strawRows;
    const yTop = peakY + (eaveY - peakY) * t;
    const halfSpan = (w / 2 + oh) * (0.16 + t * 0.84);
    const n = Math.floor(halfSpan / 3.4);
    for (let i = -n; i <= n; i++) {
      const sx = cx + (halfSpan / n) * i;
      const jitterY = rand(rng, -1.4, 1.4);
      const len = rand(rng, 4, 8);
      const lean = (sx - cx) * 0.045;
      d.push(Q(sx, yTop + jitterY, sx + lean * 0.5, yTop + len * 0.6, sx + lean, yTop + len));
    }
  }

  // ---- Chhat ki dhaar (ridge)
  d.push(Q(cx - 10, peakY + 2, cx, peakY - 2, cx + 10, peakY + 2));

  // ---- Darwaza
  const dw = 17;
  d.push(poly([[cx - dw / 2, baseY], [cx - dw / 2, baseY - 22], [cx + dw / 2, baseY - 22], [cx + dw / 2, baseY]]));
  d.push(hatch({ rng, x: cx - dw / 2 + 1, y: baseY - 21, w: dw - 2, h: 20, angle: 1.4, spacing: 1.6, jitter: 0.25 }));

  // ---- Khidki
  d.push(poly([[cx + 22, wallTop + 8], [cx + 34, wallTop + 8], [cx + 34, wallTop + 18], [cx + 22, wallTop + 18], [cx + 22, wallTop + 8]]));
  d.push(L(cx + 28, wallTop + 8, cx + 28, wallTop + 18));
  d.push(L(cx + 22, wallTop + 13, cx + 34, wallTop + 13));

  // ---- Deewar ki halki hatching — sirf ek taraf
  d.push(
    hatch({ rng, x: cx - w / 2 + 2, y: wallTop + 3, w: 18, h: wallH - 5, angle: 1.4, spacing: 2.6, jitter: 0.35, broken: 0.45 }),
  );

  // ---- Baadh (fence) — hut ke aage
  for (let i = 0; i < 16; i++) {
    const fx = cx - w / 2 - 26 + i * 8.5;
    const fy = baseY + 8 + Math.sin(i * 0.4) * 1.5;
    d.push(L(fx, fy, fx + rand(rng, -1, 1), fy - rand(rng, 9, 14)));
  }
  d.push(Q(cx - w / 2 - 26, baseY + 2, cx, baseY + 6, cx + w / 2 + 20, baseY + 3));
  d.push(Q(cx - w / 2 - 26, baseY + 7, cx, baseY + 11, cx + w / 2 + 20, baseY + 8));

  return d.join("");
}

/**
 * Kele ke ped — sabse daayein. Lambe mudhe tane, chaude patte
 * jinke kinare phate hue, aur beech mein moti nas.
 */
export function bananaPlants() {
  const rng = makeRng(7373);
  const d: string[] = [];

  const plants = [
    { x: 952, baseY: 396, h: 92, leaves: 7 },
    { x: 990, baseY: 404, h: 76, leaves: 6 },
    { x: 924, baseY: 400, h: 62, leaves: 5 },
  ];

  for (const p of plants) {
    // Tana
    const topY = p.baseY - p.h;
    d.push(Q(p.x, p.baseY, p.x - 3, p.baseY - p.h * 0.5, p.x - 1, topY));
    d.push(Q(p.x + 6, p.baseY, p.x + 3, p.baseY - p.h * 0.5, p.x + 4, topY));
    // Tane ki lakeerein
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      const y = p.baseY - p.h * t;
      d.push(L(p.x + 0.5, y, p.x + 4.5, y - 1));
    }

    /* Patte.
       PEHLI KOSHISH mein har patte ki DONO kinare + poori chaudai ki
       nasein DONO taraf banayi thi. Kai patte ek doosre pe chadhe to
       wo sab lakeerein mil kar "jaal/net" jaisi dikhne lagi, patte
       jaisi nahi. Ab har patta kam lakeeron mein banta hai — ek
       midrib, do kinare, aur nasein sirf THODI si, dono taraf poori
       chaudai tak nahi. Patte bhi kam aur bade hain (overlap kam). */
    for (let i = 0; i < p.leaves; i++) {
      // Angle spread kam — patte upar-bahar ki taraf, har disha mein nahi
      const a = -Math.PI / 2 + rand(rng, -1.15, 1.15);
      const len = rand(rng, 46, 74);
      const sx = p.x + 2;
      const sy = topY + rand(rng, 0, 10);
      const droop = len * 0.3;
      const ex = sx + Math.cos(a) * len;
      const ey = sy + Math.sin(a) * len + droop;
      const perp = a + Math.PI / 2;
      const wide = rand(rng, 8, 12);

      const mx = (sx + ex) / 2;
      const my = (sy + ey) / 2 - 4;

      // Midrib
      d.push(Q(sx, sy, mx, my, ex, ey));
      // Do kinare — patte ka aakar
      d.push(Q(sx, sy, mx + Math.cos(perp) * wide, my + Math.sin(perp) * wide, ex, ey));
      d.push(Q(sx, sy, mx - Math.cos(perp) * wide, my - Math.sin(perp) * wide, ex, ey));

      // Nasein — sirf 4-5, aur adhi chaudai tak (kinare tak nahi,
      // warna phir se jaal ban jaata hai)
      const veins = 5;
      for (let v = 1; v < veins; v++) {
        const t = v / veins;
        const vx = sx + (ex - sx) * t;
        const vy = sy + (ey - sy) * t - 4 * Math.sin(Math.PI * t);
        const spread = wide * Math.sin(Math.PI * t) * 0.55;
        const side = v % 2 === 0 ? 1 : -1; // ek baar ek taraf, ek baar doosri
        d.push(
          L(vx, vy, vx + Math.cos(perp) * spread * side, vy + Math.sin(perp) * spread * side),
        );
      }

      // Phata hua kinara — ek chhota cut, banana leaf ki pehchaan
      const tearT = rand(rng, 0.45, 0.75);
      const tx = sx + (ex - sx) * tearT;
      const ty = sy + (ey - sy) * tearT - 4 * Math.sin(Math.PI * tearT);
      d.push(L(tx, ty, tx + Math.cos(perp) * wide * 0.8, ty + Math.sin(perp) * wide * 0.8));
    }
  }

  return d.join("");
}

/**
 * KHET — neeche-daayein ka poora hissa. Ye scene ka sabse ghana
 * texture hai: sainkdon chhote strokes, curved rows mein, aur
 * perspective ke saath door jaake chhote/ghane hote hue.
 */
export function cropField() {
  const rng = makeRng(9090);
  const d: string[] = [];

  const rows = 30;
  const topY = 384;
  const botY = 552;

  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1);
    // Perspective: door ki rows paas-paas, aage ki door-door
    const y = topY + (botY - topY) * Math.pow(t, 1.55);
    const leftX = 596 - t * 96;
    const rightX = 1010;
    // Row ki halki curve
    const bow = 8 + t * 16;

    // Row ki zameen ki lakeer
    d.push(Q(leftX, y, (leftX + rightX) / 2, y + bow, rightX, y - 4));

    /* Us row pe fasal ke strokes.
       Pehle density 26→72 thi, jisse khet lagbhag thos kaala pad
       gaya tha aur poore scene ka wazan neeche-daayein khinch raha
       tha. Reference mein khet ghana to hai par uske beech zameen
       bhi dikhti hai. Ab density kam (18→44). */
    const density = 18 + Math.floor(t * 26);
    for (let i = 0; i < density; i++) {
      const p = i / density;
      const px = leftX + (rightX - leftX) * p + rand(rng, -3, 3);
      // Row ki curve ke hisaab se y
      const py =
        y + Math.sin(Math.PI * p) * bow + rand(rng, -1.6, 1.6);
      const hgt = (3 + t * 12) * rand(rng, 0.65, 1.3);
      const lean = rand(rng, -0.32, 0.32) * hgt;
      // Fasal ka danthal
      d.push(Q(px, py, px + lean * 0.4, py - hgt * 0.6, px + lean, py - hgt));
      // Baali (crop head) — sirf aage ki rows mein dikhti hai
      if (t > 0.42 && rng() > 0.55) {
        const hx = px + lean;
        const hy = py - hgt;
        d.push(Q(hx, hy, hx + lean * 0.5, hy - 2.4, hx + lean * 0.2, hy - 4.2));
      }
    }
  }

  // Khet ki mend (boundary ridges) — do curved lakeerein
  d.push(Q(596, 384, 760, 400, 1010, 380));
  d.push(Q(586, 396, 760, 414, 1010, 394));

  return d.join("");
}

/**
 * Mitti ka raasta — neeche-baayein se gaon ki taraf, perspective
 * mein patla hota hua. Aurat aur bail-gaadi dono isi pe hain.
 */
export function dirtPath() {
  const rng = makeRng(1515);
  const d: string[] = [];

  // Do kinare — door jaake paas aate hain
  d.push(C3(96, 552, 210, 486, 336, 424, 520, 366));
  d.push(C3(330, 552, 396, 484, 470, 420, 560, 364));

  // Beech ki halki lakeerein — pahiye ke nishaan
  d.push(C3(200, 552, 290, 486, 396, 424, 536, 366));
  d.push(C3(258, 552, 336, 486, 428, 424, 546, 366));

  // Mitti ka texture — chhote horizontal marks, aage ghane
  for (let i = 0; i < 260; i++) {
    const t = Math.pow(rng(), 0.62);
    const yy = 366 + t * 186;
    const spanL = 96 + (520 - 96) * (1 - t) * 0.0 + (1 - t) * 0;
    // Raaste ki chaudai us height pe
    const leftEdge = 520 - (520 - 96) * t;
    const rightEdge = 560 - (560 - 330) * t;
    const x = rand(rng, Math.min(leftEdge, rightEdge), Math.max(leftEdge, rightEdge));
    const len = rand(rng, 2.5, 9) * (0.4 + t);
    d.push(Q(x, yy, x + len * 0.5, yy + rand(rng, -0.8, 0.8), x + len, yy));
    void spanL;
  }

  // Kankar/patthar — stipple
  d.push(stipple(rng, 150, 430, 340, 120, 170));

  return d.join("");
}

/** Aas-paas ki ghaas, jhaadiyaan aur chhote paudhe */
export function vegetation() {
  const rng = makeRng(3131);
  const d: string[] = [];

  // Raaste ke kinare ghaas
  for (let i = 0; i < 46; i++) {
    const t = rng();
    const y = 380 + t * 168;
    const side = rng() > 0.5;
    const edge = side
      ? 520 - (520 - 96) * t - rand(rng, 4, 40)
      : 560 - (560 - 330) * t + rand(rng, 4, 30);
    d.push(grassTuft(rng, edge, y, rand(rng, 5, 13), Math.floor(rand(rng, 3, 6))));
  }

  // Baayein neeche ka foreground — ghana jhund
  for (let i = 0; i < 30; i++) {
    d.push(grassTuft(rng, rand(rng, 40, 300), rand(rng, 500, 556), rand(rng, 9, 20), 6));
  }

  // Gaon ke aage chhoti jhaadiyaan
  const bushes: Array<[number, number, number]> = [
    [408, 346, 13],
    [498, 344, 10],
    [578, 346, 12],
    [676, 345, 9],
    [726, 348, 11],
    [790, 350, 10],
  ];
  for (const [bx, by, br] of bushes) {
    for (let i = 0; i < 34; i++) {
      const a = rand(rng, 0, Math.PI * 2);
      const rr = br * rand(rng, 0.25, 1);
      const px = bx + Math.cos(a) * rr;
      const py = by + Math.sin(a) * rr * 0.6;
      d.push(Q(px, py, px + rand(rng, -1.4, 1.4), py - 2.4, px + rand(rng, -1.8, 1.8), py - rand(rng, 3, 6)));
    }
  }

  // Door ke chhote ped — gaon ke peeche
  const farTrees: Array<[number, number, number]> = [
    [268, 330, 15],
    [300, 336, 11],
    [704, 328, 13],
    [786, 332, 14],
    [822, 336, 10],
  ];
  for (const [tx, ty, th] of farTrees) {
    d.push(L(tx, ty, tx, ty - th * 0.5));
    for (let i = 0; i < 26; i++) {
      const a = rand(rng, 0, Math.PI * 2);
      const rr = th * 0.5 * rand(rng, 0.3, 1);
      const px = tx + Math.cos(a) * rr;
      const py = ty - th * 0.55 + Math.sin(a) * rr * 0.85;
      d.push(Q(px, py, px + 1.4, py - 1.4, px + rand(rng, -2, 2), py - rand(rng, 2, 4)));
    }
  }

  // Zameen ki lakeer — gaon ke saamne
  d.push(Q(0, 352, 300, 346, 596, 352));
  d.push(Q(596, 352, 800, 358, 1010, 352));

  return d.join("");
}
