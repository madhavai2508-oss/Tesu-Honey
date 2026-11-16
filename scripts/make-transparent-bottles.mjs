/**
 * Parchment background ke liye TRANSPARENT bottle images banata hai.
 *
 *   node scripts/make-transparent-bottles.mjs
 *
 * Kyun chahiye:
 *   `public/images/products/*-bottle.webp` ka background SAFED hai —
 *   wo purani site ke liye theek hai (wahan page bhi safed hai), par
 *   `/new` ka background cream parchment hai, to safed jar ke peeche
 *   ek bhadda safed chaukor dikhne lagta hai.
 *
 *   Asli source (`P:\Dihat\IMAGES\Bottle_*.png`) mein alpha channel
 *   hai. To safed hataane ki koshish (chroma-key jaisa jugaad) karne
 *   ki zaroorat hi nahi — seedha source se transparent WebP bana lo.
 *
 * Output: public/images/products/transparent/<slug>-bottle.webp
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = "P:\\Dihat\\IMAGES";
const OUT = join(root, "public", "images", "products", "transparent");

/** Bottles — inke source mein alpha PEHLE SE hai */
const MAP = {
  "Bottle_Tulsi.png": "tulsi-bottle.webp",
  "Bottle_Acacia.png": "acacia-bottle.webp",
  "Bottle_Multiflora.png": "multifloral-bottle.webp",
  "Bottle_Berseem.png": "barseem-bottle.webp",
};

/**
 * Boxes — inke source mein alpha NAHI hai, background lagbhag safed
 * (~252) hai. Isliye alpha luminance se banate hain.
 *
 * Ye chalta isliye hai kyunki chaaron box ka rang background se
 * kaafi door hai — sabse halka wala Acacia bhi ~228 luminance pe hai,
 * jabki background 252+. To 236–248 ke beech ek soft ramp dono ko
 * saaf alag kar deta hai, aur ramp hone ki wajah se kinare kat-te
 * nahi (hard threshold se jagged edge aata).
 */
const BOX_MAP = {
  "Tulsi box.png": "tulsi-box.webp",
  "Acacia box.png": "acacia-box.webp",
  "MultiFlora box.png": "multifloral-box.webp",
  "Barseem box.png": "barseem-box.webp",
};

/** Is se upar = poora transparent */
const BG_MAX = 248;
/** Is se neeche = poora opaque */
const FG_MAX = 236;

/** Card mein jar ki oonchai isse control hoti hai — 720 retina ke liye kaafi */
const TARGET_H = 720;

async function main() {
  mkdirSync(OUT, { recursive: true });

  for (const [src, dest] of Object.entries(MAP)) {
    const srcPath = join(SOURCE, src);
    if (!existsSync(srcPath)) {
      console.log(`  ${src.padEnd(24)} → MISSING`);
      continue;
    }

    const meta = await sharp(srcPath).metadata();
    if (!meta.hasAlpha) {
      console.warn(`  ${src.padEnd(24)} → alpha NAHI hai, chhod diya`);
      continue;
    }

    /* Trim alpha ke hisaab se — jar ke charo taraf ki khaali jagah
       hat jaati hai, isliye har card mein jar barabar bhara dikhta
       hai chahe source mein margin alag-alag ho. */
    const buf = await sharp(srcPath)
      .trim()
      .resize({ height: TARGET_H, fit: "inside", withoutEnlargement: false })
      .webp({ quality: 88, effort: 6, alphaQuality: 100 })
      .toBuffer();

    const out = await sharp(buf).metadata();
    writeFileSync(join(OUT, dest), buf);
    console.log(
      `  ${src.padEnd(24)} → ${dest.padEnd(26)} ${out.width}x${out.height}  ${Math.round(buf.length / 1024)} KB  alpha=${out.hasAlpha}`,
    );
  }

  // ---- Boxes — alpha luminance se banate hain ----
  for (const [src, dest] of Object.entries(BOX_MAP)) {
    const srcPath = join(SOURCE, src);
    if (!existsSync(srcPath)) {
      console.log(`  ${src.padEnd(24)} → MISSING`);
      continue;
    }

    const { data, info } = await sharp(srcPath)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const px = info.width * info.height;
    for (let i = 0; i < px; i++) {
      const o = i * info.channels;
      const lum = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
      let a = 255;
      if (lum >= BG_MAX) a = 0;
      else if (lum > FG_MAX) a = Math.round(((BG_MAX - lum) / (BG_MAX - FG_MAX)) * 255);
      // Pehle se transparent pixel ko aur transparent hi rehne do
      data[o + 3] = Math.min(data[o + 3], a);
    }

    const buf = await sharp(data, {
      raw: { width: info.width, height: info.height, channels: info.channels },
    })
      .trim()
      .resize({ height: TARGET_H, fit: "inside" })
      .webp({ quality: 88, effort: 6, alphaQuality: 100 })
      .toBuffer();

    const out = await sharp(buf).metadata();
    writeFileSync(join(OUT, dest), buf);
    console.log(
      `  ${src.padEnd(24)} → ${dest.padEnd(26)} ${out.width}x${out.height}  ${Math.round(buf.length / 1024)} KB  alpha=${out.hasAlpha}`,
    );
  }

  console.log(`\nlikh diya: ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
