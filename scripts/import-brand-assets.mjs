/**
 * User ke apne assets (`P:\Dihat\assets`) ko site ke `public/` mein
 * laata hai — web-ready WebP, transparent background ke saath.
 *
 *   node scripts/import-brand-assets.mjs
 *
 * Kyun script: assets ke naam mein space hain, kuch mein background
 * hai jo hatana padta hai, aur sab ko ek jaisa naap/format chahiye.
 * Haath se karne pe har baar galti hoti.
 *
 * ASLI FILES KO HAATH NAHI LAGTA — sirf padhi jaati hain.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = "P:\\Dihat\\assets";
const OUT_FLOWERS = join(root, "public", "images", "art", "flowers");
const OUT_ART = join(root, "public", "images", "art");

/** Phool — inme alpha PEHLE SE hai, bas naap chhota karna hai */
const FLOWERS = {
  "tulsi flower.png": "tulsi.webp",
  "acacia flower.png": "acacia.webp",
  "multifloral flower.png": "multifloral.webp",
  "barseem.png": "barseem.webp",
};

async function flowers() {
  mkdirSync(OUT_FLOWERS, { recursive: true });
  for (const [src, dest] of Object.entries(FLOWERS)) {
    const p = join(ASSETS, src);
    if (!existsSync(p)) {
      console.log(`  ${src.padEnd(26)} → MISSING`);
      continue;
    }
    const buf = await sharp(p)
      .trim()
      .resize({ height: 900, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 90, effort: 6, alphaQuality: 100 })
      .toBuffer();
    const m = await sharp(buf).metadata();
    writeFileSync(join(OUT_FLOWERS, dest), buf);
    console.log(
      `  ${src.padEnd(26)} → flowers/${dest.padEnd(18)} ${m.width}x${m.height} ${Math.round(buf.length / 1024)}KB alpha=${m.hasAlpha}`,
    );
  }
}

/**
 * Gifting photo — iska background KAALA hai (0,0,0), aur banner ka
 * background cream. Isliye kaale ko transparent karte hain.
 *
 * Threshold neeche rakha hai (soft ramp 10→34) kyunki product khud
 * bhi gehra hai — gehre hare box ka kinara na kat jaaye. Pure black
 * hi jaata hai, product bacha rehta hai.
 */
async function gifting() {
  const src = join(ASSETS, "gifting image .jpeg");
  if (!existsSync(src)) {
    console.log("  gifting image .jpeg      → MISSING");
    return;
  }
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const BG_MAX = 10;
  const FG_MIN = 34;
  for (let i = 0; i < info.width * info.height; i++) {
    const o = i * info.channels;
    const lum = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
    let a = 255;
    if (lum <= BG_MAX) a = 0;
    else if (lum < FG_MIN) a = Math.round(((lum - BG_MAX) / (FG_MIN - BG_MAX)) * 255);
    data[o + 3] = Math.min(data[o + 3], a);
  }
  const buf = await sharp(data, {
    raw: { width: info.width, height: info.height, channels: info.channels },
  })
    .trim()
    .resize({ height: 900, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 90, effort: 6, alphaQuality: 100 })
    .toBuffer();
  const m = await sharp(buf).metadata();
  mkdirSync(OUT_ART, { recursive: true });
  writeFileSync(join(OUT_ART, "gift-set.webp"), buf);
  console.log(
    `  gifting image .jpeg        → gift-set.webp      ${m.width}x${m.height} ${Math.round(buf.length / 1024)}KB alpha=${m.hasAlpha}`,
  );
}

/**
 * Footer ka beehive — ismein alpha PEHLE SE hai, aur hive + vegetation
 * + madhumakhi teeno ek hi image mein hain. Isliye alag se bee ya
 * ghaas banane ki zaroorat nahi.
 */
async function hive() {
  const src = join(ASSETS, "footer beehive.png");
  if (!existsSync(src)) {
    console.log("  footer beehive.png         → MISSING");
    return;
  }
  const buf = await sharp(src)
    .trim()
    .resize({ width: 1100, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 92, effort: 6, alphaQuality: 100 })
    .toBuffer();
  const m = await sharp(buf).metadata();
  mkdirSync(OUT_ART, { recursive: true });
  writeFileSync(join(OUT_ART, "footer-hive.webp"), buf);
  console.log(
    `  footer beehive.png         → footer-hive.webp   ${m.width}x${m.height} ${Math.round(buf.length / 1024)}KB alpha=${m.hasAlpha}`,
  );
}

await flowers();
await gifting();
await hive();
console.log("\ndone");
