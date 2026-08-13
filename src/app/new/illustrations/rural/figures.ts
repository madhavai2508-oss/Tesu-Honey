import { makeRng, rand, Q, L, C3, poly, hatch } from "../engraving";

/**
 * Bail-gaadi — do bail, joot (yoke), gaadi, spoke wale pahiye aur
 * gaadiwan. Reference mein ye beech-neeche ka mukhya storytelling
 * element hai, aur bail baayein ki taraf chal rahe hain.
 *
 * Bail ko "emoji jaisa" hone se bachane ke liye anatomy alag-alag
 * hisson mein banayi hai: dhad, kandha ka kook (Indian humped
 * cattle ki pehchaan), gardan, sir, seeng, kaan, chaar taangein,
 * poonch — sab alag stroke.
 */

const GROUND = 404;

/**
 * Ek bail — baayein ki taraf munh.
 *
 * PEHLI KOSHISH galat thi: dhad ke liye do C3 curve EK HI point se
 * shuru aur EK HI point pe khatam ho rahe the, jisse "lens/blob"
 * jaisa aakar bana, aur uske upar hump + gardan + sir sab chadh gaye
 * — render mein bail ek kaali scribble jaisi dikh rahi thi.
 *
 * Ab dhad chaar ALAG hisson se banta hai, har ek ka apna shuru aur
 * ant — peeth (hump ke saath), pet, chhaati, aur peechhe ka hissa.
 * Isse aakar hamesha padha jaata hai, chahe curve thoda idhar-udhar ho.
 *
 *      chest ─────── back ─────── rump
 *        │                          │
 *      belly ──────────────────── rear
 */
function ox(x: number, y: number, seed: number, s = 1) {
  const rng = makeRng(seed);
  const d: string[] = [];

  const chestX = x;
  const rumpX = x + 52 * s;
  const backY = y - 11 * s;
  const bellyY = y + 11 * s;

  // ---- Peeth: chhaati se kandhe ka kook, phir peeth, phir rump
  d.push(
    C3(
      chestX + 2 * s, backY + 2 * s,
      chestX + 10 * s, backY - 11 * s,   // kook (hump) — desi bail ki pehchaan
      chestX + 20 * s, backY - 2 * s,
      chestX + 30 * s, backY,
    ),
  );
  d.push(Q(chestX + 30 * s, backY, rumpX - 8 * s, backY - 1 * s, rumpX, backY + 3 * s));

  // ---- Pet — beech mein halka jhukav
  d.push(
    C3(
      chestX + 3 * s, bellyY - 2 * s,
      chestX + 16 * s, bellyY + 2 * s,
      chestX + 34 * s, bellyY + 2 * s,
      rumpX - 2 * s, bellyY - 3 * s,
    ),
  );

  // ---- Chhaati aur peechhe ka hissa
  d.push(Q(chestX + 2 * s, backY + 2 * s, chestX - 1 * s, y, chestX + 3 * s, bellyY - 2 * s));
  d.push(Q(rumpX, backY + 3 * s, rumpX + 3 * s, y, rumpX - 2 * s, bellyY - 3 * s));

  // ---- Gardan + sir (baayein-neeche ki taraf)
  const hx = chestX - 17 * s;
  const hy = y + 1 * s;
  d.push(Q(chestX + 3 * s, backY + 3 * s, chestX - 7 * s, backY + 4 * s, hx + 4 * s, hy - 6 * s));
  d.push(Q(chestX + 3 * s, bellyY - 4 * s, chestX - 7 * s, y + 5 * s, hx + 4 * s, hy + 4 * s));

  // Sir — lamba muh, thoda neeche
  d.push(
    poly([
      [hx + 4 * s, hy - 6 * s],
      [hx - 7 * s, hy - 2 * s],
      [hx - 8 * s, hy + 2 * s],
      [hx + 4 * s, hy + 4 * s],
    ]),
  );
  // Naak
  d.push(L(hx - 7 * s, hy - 1 * s, hx - 6 * s, hy + 1 * s));

  // ---- Seeng — dono taraf, bahar-upar mudhe hue
  d.push(Q(hx + 3 * s, hy - 6 * s, hx + 2 * s, hy - 15 * s, hx - 4 * s, hy - 16 * s));
  d.push(Q(hx + 5 * s, hy - 6 * s, hx + 10 * s, hy - 14 * s, hx + 6 * s, hy - 17 * s));

  // ---- Kaan + aankh
  d.push(Q(hx + 5 * s, hy - 4 * s, hx + 11 * s, hy - 6 * s, hx + 10 * s, hy - 1 * s));
  d.push(L(hx - 1 * s, hy - 3 * s, hx, hy - 3 * s));

  // ---- Chaar taangein — chalte hue, isliye alag-alag angle
  const legs: Array<[number, number, number]> = [
    [chestX + 8 * s, bellyY, -3 * s],
    [chestX + 14 * s, bellyY, 2.5 * s],
    [rumpX - 12 * s, bellyY, -2 * s],
    [rumpX - 5 * s, bellyY, 3 * s],
  ];
  for (const [lx, ly, lean] of legs) {
    const len = GROUND - ly;
    // Ghutna — seedhi lakeer ki jagah do hisse, taaki taang jaisi lage
    const kneeX = lx + lean * 0.35;
    const kneeY = ly + len * 0.5;
    d.push(Q(lx, ly, kneeX, kneeY - len * 0.1, kneeX, kneeY));
    d.push(Q(kneeX, kneeY, kneeX + lean * 0.4, kneeY + len * 0.3, lx + lean, GROUND));
    d.push(L(lx + lean - 1.8 * s, GROUND, lx + lean + 1.8 * s, GROUND)); // khur
  }

  // ---- Poonch
  d.push(Q(rumpX + 1 * s, backY + 5 * s, rumpX + 6 * s, y + 8 * s, rumpX + 3 * s, y + 18 * s));
  d.push(Q(rumpX + 3 * s, y + 18 * s, rumpX + 5 * s, y + 21 * s, rumpX + 2 * s, y + 23 * s));

  // ---- Halki hatching — pet ke neeche, volume ke liye
  d.push(
    hatch({
      rng,
      x: chestX + 10 * s,
      y: y + 4 * s,
      w: 30 * s,
      h: 7 * s,
      angle: 0.22,
      spacing: 2.3,
      jitter: 0.3,
      broken: 0.5,
    }),
  );

  return d.join("");
}

export function bullockCart() {
  const rng = makeRng(8080);
  const d: string[] = [];

  // Do bail — peechhe wala thoda upar/daayein, taaki jodi lage aur
  // depth aaye (dono bilkul ek jagah honge to ek hi dikhega)
  d.push(ox(548, 380, 3002, 0.9));  // peechhe wala pehle — aage wala uske upar
  d.push(ox(542, 386, 3001, 1.0));

  // ---- Joot (yoke) — dono bailon ke kandhon pe
  d.push(L(548, 368, 600, 362));
  d.push(L(548, 371, 600, 365));
  d.push(Q(552, 370, 555, 377, 551, 382));
  d.push(Q(586, 366, 589, 373, 585, 378));

  // ---- Gaadi ka dhaancha
  const cartX = 612;
  const cartY = 366;
  d.push(L(600, cartY, cartX + 56, cartY));          // platform upar
  d.push(L(602, cartY + 7, cartX + 54, cartY + 7));  // platform neeche
  d.push(L(cartX + 56, cartY, cartX + 54, cartY + 7));
  // Shaft — bailon tak jaati hai
  d.push(L(604, cartY + 2, 548, 366));

  // Peeche ka takhta / railing
  d.push(L(cartX + 52, cartY, cartX + 52, cartY - 16));
  d.push(L(cartX + 20, cartY, cartX + 20, cartY - 14));
  d.push(L(cartX + 20, cartY - 14, cartX + 52, cartY - 16));
  for (let i = 1; i < 5; i++) {
    const rx = cartX + 20 + (32 / 5) * i;
    d.push(L(rx, cartY, rx, cartY - 14 - i * 0.4));
  }

  // ---- Pahiya — spokes ke saath
  const wheel = (wx: number, wy: number, r: number, spokes: number) => {
    const w: string[] = [];
    // Rim (do circle — mota rim)
    for (const rr of [r, r - 2]) {
      const pts: Array<[number, number]> = [];
      for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.22) {
        pts.push([wx + Math.cos(a) * rr, wy + Math.sin(a) * rr]);
      }
      w.push(poly(pts));
    }
    // Hub
    const hub: Array<[number, number]> = [];
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.5) {
      hub.push([wx + Math.cos(a) * 2.6, wy + Math.sin(a) * 2.6]);
    }
    w.push(poly(hub));
    // Spokes
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2 + 0.12;
      w.push(L(wx + Math.cos(a) * 2.6, wy + Math.sin(a) * 2.6, wx + Math.cos(a) * (r - 2), wy + Math.sin(a) * (r - 2)));
    }
    return w.join("");
  };

  d.push(wheel(cartX + 16, GROUND - 13, 13, 10));
  d.push(wheel(cartX + 50, GROUND - 12, 12, 10));

  // ---- Gaadiwan — gaadi pe khada/baitha
  const mx = cartX + 30;
  const my = cartY - 16;
  d.push(Q(mx, my, mx - 2, my - 7, mx, my - 12));                  // dhad
  d.push(Q(mx, my - 12, mx + 1, my - 16, mx + 2, my - 17));        // gardan
  const hr: Array<[number, number]> = [];
  for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.5) {
    hr.push([mx + 2 + Math.cos(a) * 3.6, my - 20 + Math.sin(a) * 3.6]);
  }
  d.push(poly(hr));                                                // sir
  d.push(Q(mx - 1, my - 23, mx + 2, my - 26, mx + 6, my - 23));    // pagdi
  d.push(Q(mx, my - 10, mx - 8, my - 8, mx - 14, my - 4));         // haath (rassi pakde)
  d.push(L(mx - 14, my - 4, 592, 362));                            // rassi
  d.push(Q(mx, my, mx - 3, my + 8, mx - 4, my + 14));              // taang
  d.push(Q(mx + 2, my, mx + 4, my + 8, mx + 5, my + 13));

  // Dhoti ki fold
  d.push(
    hatch({ rng, x: mx - 5, y: my - 10, w: 10, h: 10, angle: 1.35, spacing: 2.2, jitter: 0.3, broken: 0.4 }),
  );

  return d.join("");
}

/**
 * Gaon ki aurat — peeche se, saree, sir pe matka. Foreground mein
 * hai isliye door ke gharon se kaafi badi.
 */
export function walkingWoman() {
  const rng = makeRng(4242);
  const d: string[] = [];

  const x = 322;
  const footY = 442;
  const headY = 366;

  // ---- Matka (sir pe)
  d.push(Q(x - 9, headY - 16, x, headY - 27, x + 9, headY - 16));
  d.push(Q(x - 9, headY - 16, x, headY - 8, x + 9, headY - 16));
  d.push(L(x - 6, headY - 17, x + 6, headY - 17));
  // Matke pe do halki lakeerein — mitti ka ghada
  d.push(Q(x - 8, headY - 20, x, headY - 24, x + 8, headY - 20));

  // ---- Sir + saree ka pallu (sir dhaka hua)
  d.push(Q(x - 8, headY - 8, x, headY - 13, x + 8, headY - 8));
  d.push(Q(x - 8, headY - 8, x - 10, headY + 10, x - 8, headY + 22));
  d.push(Q(x + 8, headY - 8, x + 10, headY + 10, x + 9, headY + 22));

  // ---- Dhad — saree ka upar ka hissa
  d.push(C3(x - 8, headY + 22, x - 11, headY + 38, x - 10, headY + 50, x - 9, headY + 58));
  d.push(C3(x + 9, headY + 22, x + 12, headY + 38, x + 12, headY + 50, x + 11, headY + 58));

  // ---- Saree ka lehenga — neeche chaudi, chalte hue thodi hilti
  d.push(C3(x - 9, headY + 58, x - 14, footY - 24, x - 16, footY - 10, x - 15, footY - 2));
  d.push(C3(x + 11, headY + 58, x + 16, footY - 24, x + 18, footY - 10, x + 16, footY - 2));
  d.push(Q(x - 15, footY - 2, x, footY + 3, x + 16, footY - 2));

  // ---- Saree ki fold — engraving mein kapde ki jaan yahi hai
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const topX = x - 7 + t * 15;
    const botX = x - 14 + t * 29;
    const wob = rand(rng, -1.6, 1.6);
    d.push(
      C3(topX, headY + 30, topX + wob, headY + 60, botX + wob, footY - 26, botX, footY - 4),
    );
  }

  // Pallu — kandhe se neeche latakta hua
  d.push(C3(x + 8, headY + 14, x + 16, headY + 34, x + 18, headY + 52, x + 14, headY + 66));
  d.push(C3(x + 4, headY + 16, x + 12, headY + 36, x + 14, headY + 54, x + 11, headY + 66));

  // ---- Ek haath matke ko sambhalta hua
  d.push(C3(x + 7, headY + 6, x + 15, headY - 2, x + 13, headY - 12, x + 7, headY - 15));

  // ---- Pair (halka sa dikhta hua)
  d.push(L(x - 3, footY - 2, x - 3, footY + 3));
  d.push(L(x + 5, footY - 2, x + 5, footY + 2));

  // ---- Halki chhaya
  d.push(
    hatch({ rng, x: x - 16, y: footY + 2, w: 34, h: 5, angle: 0.1, spacing: 2.2, jitter: 0.4, broken: 0.4 }),
  );

  return d.join("");
}

export const FIGURE_GROUND_Y = GROUND;
