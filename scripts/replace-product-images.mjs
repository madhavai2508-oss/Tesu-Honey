/**
 * Naye product photos ko site ke images se badalta hai.
 *
 *   node scripts/replace-product-images.mjs            (sirf dikhata hai, badalta nahi)
 *   node scripts/replace-product-images.mjs --apply    (asli mein badalta hai)
 *
 * Kyun ek script:
 *   - Source PNG hain (700 KB - 1.5 MB). Unhe seedha daal dena page bhaari kar
 *     deta. WebP mein badalne se wahi photo ~10x chhoti ho jaati hai.
 *   - File ke naam alag hain (Berseem/Multiflora vs barseem/multifloral).
 *     Mapping ek jagah likhi hai taaki galat file galat product pe na chali jaaye.
 *   - Purani files backup mein chali jaati hain, mit-ti nahi.
 */

import {
  existsSync,
  mkdirSync,
  copyFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = "P:\\Dihat\\IMAGES";
const DEST = join(root, "public", "images", "products");

/**
 * Har run ka backup apni tareekh wale folder mein jaata hai.
 *
 * Pehle sab kuch seedha `_backup/` mein jaata tha aur "already hai to chhod do"
 * wala check tha. Us se pehli baar to theek chala, par doosri baar jo photos
 * hatti hain unka backup banta hi nahi tha — wo chup-chaap hamesha ke liye
 * chali jaati thi. Tareekh se har run alag reh jaata hai.
 */
const stamp = new Date().toISOString().slice(0, 10);
const BACKUP = join(DEST, "_backup", stamp);

/**
 * Source ka naam → site ka naam. Slug wahi jo database mein hai.
 *
 * Naam bilkul waise likhe hain jaise disk pe hain — "Barseem" (Berseem nahi)
 * aur "MultiFlora" (bada F). Windows pe case se farak nahi padta, par ye
 * script Linux pe bhi chal sakti hai, aur wahan padta hai.
 */
const MAP = {
  "Bottle_Tulsi.png": "tulsi-bottle.webp",
  "Bottle_Acacia.png": "acacia-bottle.webp",
  "Bottle_Multiflora.png": "multifloral-bottle.webp",
  "Bottle_Berseem.png": "barseem-bottle.webp",
  "Tulsi box.png": "tulsi-box.webp",
  "Acacia box.png": "acacia-box.webp",
  "MultiFlora box.png": "multifloral-box.webp",
  "Barseem box.png": "barseem-box.webp",
};

/* ─────────────────────────────────────────────────────────────
   FRAMING — sabse zaroori hissa

   Product card mein box aur bottle ek hi jagah, ek doosre ke UPAR
   rakhe jaate hain, aur box se bottle mein badalte hain (dekho
   `product-media.tsx`). Ye tabhi theek dikhta hai jab dono photos:

     • square hon (warna ek doosre se chhoti render hogi), aur
     • dono mein product canvas ka utna hi hissa ghere jitna abhi hai.

   Site pe abhi jo 8 photos hain, unme naap ye hai:
       bottle → product canvas ki 57.9% height
       box    → product canvas ki 76.6% height

   Nayi source photos in dono se alag hain — bottle landscape
   (1536x1024) hai aur box canvas ko lagbhag chhoo raha hai (96.7%).
   Seedha daal dete to har product achanak bada dikhta aur uska
   margin khatam ho jaata.

   Isliye har photo ka product pehle naapa jaata hai (trim), phir
   upar wale hisse pe scale karke safed square ke beech mein rakha
   jaata hai. Natija: nayi artwork, purani framing.
   ───────────────────────────────────────────────────────────── */

/** Site ka canvas — abhi ki saari photos isi naap ki hain */
const CANVAS = 1080;

/** Product canvas ki kitni height ghere. Abhi live photos se naapa hua. */
const PRODUCT_HEIGHT = { bottle: 0.579, box: 0.766 };

/**
 * Background hatane ke liye. 25 pe chaaron bottle aur chaaron box ka
 * naap sthir ho jaata hai (20, 25, 30 — teeno pe wahi answer), matlab
 * ye product ki asli seemā pakad raha hai, background ka shor nahi.
 */
const TRIM_THRESHOLD = 25;

/** Naam se pata chal jaata hai ki bottle hai ya box */
const kindOf = (dest) => (dest.includes("-bottle") ? "bottle" : "box");

/**
 * Ek source photo → site ke liye taiyaar square WebP.
 *
 * Do alag pass mein hai, ek chain mein nahi. Sharp operations ko apne
 * tay kiye hue order mein chalata hai — chain mein `extend` pehle likho
 * tab bhi `resize` uske pehle chalta hai. Ek hi chain mein likhne se
 * photo center-crop ho jaati thi.
 */
async function toSquare(srcPath, kind) {
  // Pass 1 — background hatao, phir product ko sahi naap pe le aao
  const targetHeight = Math.round(CANVAS * PRODUCT_HEIGHT[kind]);
  const product = await sharp(srcPath)
    .trim({ threshold: TRIM_THRESHOLD })
    .resize({ height: targetHeight, fit: "inside" })
    .flatten({ background: "#ffffff" }) // trim alpha chhod jaata hai
    .png()
    .toBuffer();

  const { width, height } = await sharp(product).metadata();

  // Pass 2 — safed square ke theek beech mein
  const left = Math.round((CANVAS - width) / 2);
  const top = Math.round((CANVAS - height) / 2);
  const buf = await sharp(product)
    .extend({
      left,
      right: CANVAS - width - left,
      top,
      bottom: CANVAS - height - top,
      background: "#ffffff",
    })
    .webp({ quality: 82, effort: 6 })
    .toBuffer();

  return { buf, width, height };
}

const apply = process.argv.includes("--apply");
const kb = (n) => `${Math.round(n / 1024)} KB`;

async function main() {
  if (!existsSync(SOURCE)) {
    console.error(`Source folder nahi mila: ${SOURCE}`);
    process.exit(1);
  }

  // Source mein koi file mapping se bahar to nahi reh gayi
  const onDisk = readdirSync(SOURCE).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
  const unmapped = onDisk.filter((f) => !MAP[f]);
  if (unmapped.length > 0) {
    console.warn(`\nMapping mein nahi hain (chhod diye): ${unmapped.join(", ")}`);
  }

  if (apply) mkdirSync(BACKUP, { recursive: true });

  let before = 0;
  let after = 0;

  console.log(`\n${apply ? "BADAL RAHE HAIN" : "PREVIEW (--apply se asli mein badlega)"}\n`);
  console.log(
    "  source".padEnd(26) +
      "→ " +
      "destination".padEnd(26) +
      "purana".padStart(9) +
      "naya".padStart(10) +
      "  product",
  );

  for (const [src, dest] of Object.entries(MAP)) {
    const srcPath = join(SOURCE, src);
    const destPath = join(DEST, dest);

    if (!existsSync(srcPath)) {
      console.log(`  ${src.padEnd(24)} → MISSING source`);
      continue;
    }

    const oldSize = existsSync(destPath) ? statSync(destPath).size : 0;
    before += oldSize;

    const kind = kindOf(dest);
    const { buf, width, height } = await toSquare(srcPath, kind);

    after += buf.length;

    /* Har photo ka product kitna bada baitha — ye number expected ke aas-paas
       hona chahiye (bottle 57.9%, box 76.6%). Bahut alag aaye to matlab trim
       ne background theek se nahi pakda, aur us photo ko haath se dekhna hoga. */
    const gotPct = ((height / CANVAS) * 100).toFixed(1);
    const wantPct = (PRODUCT_HEIGHT[kind] * 100).toFixed(1);
    const flag = Math.abs(height / CANVAS - PRODUCT_HEIGHT[kind]) > 0.02 ? "  ← DEKHO" : "";

    if (apply) {
      // Ek hi din mein dobara chalao to pehle run ka backup bacha rehna
      // chahiye — warna wo already-badli hui file se overwrite ho jaata
      // aur us din ki asli purani photo chali jaati.
      const backupPath = join(BACKUP, dest);
      if (existsSync(destPath) && !existsSync(backupPath)) {
        copyFileSync(destPath, backupPath);
      }

      // Buffer ko SEEDHA likhte hain. Pehle `sharp(buf).toFile()` kar rahe the,
      // jo already-WebP buffer ko dobara encode kar deta tha — matlab do baar
      // compression aur bekaar ka quality loss.
      writeFileSync(destPath, buf);
    }

    console.log(
      `  ${src.padEnd(24)} → ${dest.padEnd(26)}${kb(oldSize).padStart(9)}${kb(buf.length).padStart(10)}` +
        `   ${width}x${height}  ${gotPct}% (chahiye ${wantPct}%)${flag}`,
    );
  }

  console.log(`\n  total: ${kb(before)} → ${kb(after)}`);
  if (apply) console.log(`  purani files backup mein: ${BACKUP}`);
  else console.log(`\n  Asli mein badalne ke liye: node scripts/replace-product-images.mjs --apply`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
