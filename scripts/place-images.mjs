/**
 * ─────────────────────────────────────────────────────────────
 *  IMAGES ko project mein daalne ki script
 * ─────────────────────────────────────────────────────────────
 *  `IMAGES/` folder ki raw photos ko utha ke:
 *    - WebP mein convert karta hai (PNG se ~95% chhoti)
 *    - sahi size pe resize karta hai
 *    - sahi naam aur folder mein `public/images/` ke andar rakh deta hai
 *
 *  Chalane ka tareeka (tesu/ folder se):
 *      npm run images
 *
 *  Nayi photo aaye to neeche `jobs` list mein ek line jod do aur
 *  dobara chala do. Purani files overwrite ho jaayengi.
 * ─────────────────────────────────────────────────────────────
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, "../../IMAGES");
const OUT = path.resolve(here, "../public/images");

/** [source file (IMAGES/ ke andar), destination (extension ke bina), max width] */
const jobs = [
  // ---- products: 1620x2025 (4:5) ----
  ["all boxes and bottles/tulsi bottle.png", "products/tulsi-bottle", 1400],
  ["all boxes and bottles/tulsi box.png", "products/tulsi-box", 1400],
  ["all boxes and bottles/acacia bottle.png", "products/acacia-bottle", 1400],
  ["all boxes and bottles/acacia box.png", "products/acacia-box", 1400],
  ["all boxes and bottles/barseem bottle.png", "products/barseem-bottle", 1400],
  ["all boxes and bottles/barseem box.png", "products/barseem-box", 1400],
  ["all boxes and bottles/multifloral bottle.png", "products/multifloral-bottle", 1400],
  ["all boxes and bottles/multifloral box.png", "products/multifloral-box", 1400],

  // ---- gift combos: 1402x1122 (5:4). Naam HAMESHA alphabetical order mein. ----
  ["gift combos/Acaia + Barseem.png", "gifting/acacia-barseem", 1400],
  ["gift combos/Acacia + Mutlifloral.png", "gifting/acacia-multifloral", 1400],
  ["gift combos/Acacia + tulsi.png", "gifting/acacia-tulsi", 1400],
  ["gift combos/Multifloral + Barseem.png", "gifting/barseem-multifloral", 1400],
  ["gift combos/Tulsi + Barseem.png", "gifting/barseem-tulsi", 1400],
  ["gift combos/Multi + tulsi.png", "gifting/multifloral-tulsi", 1400],

  // ---- gallery squares: 1254x1254 ----
  ["Square/1.png", "gallery-1", 1100],
  ["Square/2.png", "gallery-2", 1100],
  ["Square/3.png", "gallery-3", 1100],
  ["Square/4.png", "gallery-4", 1100],

  // ---- banners: desktop (16:9) + mobile (9:16) ----
  ["horizontal/banner 1.png", "banner-1-wide", 1920],
  ["vertical/banner 1.png", "banner-1-tall", 1080],
  ["horizontal/banner 2.png", "banner-2-wide", 1920],
  ["vertical/banner 2.png", "banner-2-tall", 1080],
  ["horizontal/banner 3.png", "banner-3-wide", 1920],
  ["vertical/banner 3.png", "banner-3-tall", 1080],
  ["horizontal/bottle banner.png", "bottle-banner-wide", 1920],
  ["vertical/bottle banner.png", "bottle-banner-tall", 1080],

  // ---- homepage ka image break ----
  ["horizontal/hero break.png", "break-wide", 1920],
  ["vertical/hero break.png", "break-tall", 1080],

  // ---- Our Story ----
  ["horizontal/story.png", "story-wide", 1920],
  ["vertical/story.png", "story-tall", 1080],
];

/**
 * Logo ka background transparent banana.
 *
 * Original "Tesu LOGO.png" 24-bit RGB hai — usme alpha channel hai hi nahi,
 * gold wordmark ke peeche solid safed bhara hua hai. Isi wajah se wo kisi bhi
 * non-white background pe safed dabbe jaisa dikhta tha.
 *
 * Yahan "unmultiply from white" kiya hai: har pixel ka alpha nikaala
 * (255 - min(r,g,b)) aur phir asli colour wapas nikaala. Isse edges ki
 * antialiasing bhi bach jaati hai — threshold lagane se edges kat-te hain.
 */
async function makeTransparent(from, { crop } = {}) {
  let pipeline = sharp(from);
  if (crop) pipeline = pipeline.extract(crop);

  const { data, info } = await pipeline
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    // Jitna safed, utna transparent
    let alpha = 255 - Math.min(r, g, b);

    // Original ka background bilkul pure white nahi hai (254 jaisa hai),
    // isliye bachi-khuchi halki si perdaah ko poora saaf kar dete hain.
    // 8 kaafi kam hai — edges ki antialiasing (alpha ~40+) safe rehti hai.
    if (alpha <= 8) alpha = 0;

    if (alpha === 0) {
      data[i] = data[i + 1] = data[i + 2] = data[i + 3] = 0;
      continue;
    }

    // composite = fg*a + white*(1-a)  →  fg = (composite - (255 - a)) / (a/255)
    const k = alpha / 255;
    data[i] = Math.max(0, Math.min(255, Math.round((r - (255 - alpha)) / k)));
    data[i + 1] = Math.max(0, Math.min(255, Math.round((g - (255 - alpha)) / k)));
    data[i + 2] = Math.max(0, Math.min(255, Math.round((b - (255 - alpha)) / k)));
    data[i + 3] = alpha;
  }

  return sharp(data, {
    raw: { width: info.width, height: info.height, channels: 4 },
  });
}

const logoSrc = path.join(SRC, "Tesu LOGO.png");
if (fs.existsSync(logoSrc)) {
  // Poora logo (flame + tesu + tagline)
  await (await makeTransparent(logoSrc))
    .resize({ width: 700, withoutEnlargement: true })
    .png({ compressionLevel: 9, palette: true, quality: 90 })
    .toFile(path.join(OUT, "logo.png"));

  // Sirf flame + "tesu" — header ke liye. Tagline itni chhoti ho jaati hai
  // ki 76px header mein padhi nahi jaati.
  await (
    await makeTransparent(logoSrc, {
      crop: { left: 250, top: 150, width: 1015, height: 500 },
    })
  )
    // Header mein 32px tall dikhta hai; 500px chaudi retina ke liye kaafi hai
    .resize({ width: 500, withoutEnlargement: true })
    .png({ compressionLevel: 9, palette: true, quality: 90 })
    .toFile(path.join(OUT, "logo-wordmark.png"));

  console.log("ok       logo.png + logo-wordmark.png  (background transparent)");
} else {
  console.log("MISSING  Tesu LOGO.png");
}

let before = 0;
let after = 0;
let missing = 0;

for (const [rel, dest, maxWidth] of jobs) {
  const from = path.join(SRC, rel);

  if (!fs.existsSync(from)) {
    console.log("MISSING ", rel);
    missing++;
    continue;
  }

  const to = path.join(OUT, `${dest}.webp`);
  fs.mkdirSync(path.dirname(to), { recursive: true });

  const srcBytes = fs.statSync(from).size;
  const meta = await sharp(from).metadata();

  await sharp(from)
    .resize({ width: Math.min(maxWidth, meta.width), withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(to);

  const outBytes = fs.statSync(to).size;
  before += srcBytes;
  after += outBytes;

  const outMeta = await sharp(to).metadata();
  console.log(
    "ok      ",
    `${dest}.webp`.padEnd(32),
    `${outMeta.width}x${outMeta.height}`.padEnd(11),
    `${(srcBytes / 1048576).toFixed(2)}MB -> ${(outBytes / 1024).toFixed(0)}KB`,
  );
}

console.log(
  `\nTOTAL  ${(before / 1048576).toFixed(1)}MB -> ${(after / 1048576).toFixed(1)}MB` +
    `  (${(100 - (after / before) * 100).toFixed(0)}% chhota)` +
    (missing ? `   |  ${missing} file abhi nahi mili` : ""),
);
