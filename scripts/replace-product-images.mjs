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
const SOURCE = "D:\\Tesu\\new images";
const DEST = join(root, "public", "images", "products");
const BACKUP = join(root, "public", "images", "products", "_backup");

/** Source ka naam → site ka naam. Slug wahi jo database mein hai. */
const MAP = {
  "Bottle_Tulsi.png": "tulsi-bottle.webp",
  "Bottle_Acacia.png": "acacia-bottle.webp",
  "Bottle_Multiflora.png": "multifloral-bottle.webp",
  "Bottle_Berseem.png": "barseem-bottle.webp",
  "Box_Tulsi.png": "tulsi-box.webp",
  "Box_Acacia.png": "acacia-box.webp",
  "Box_Multiflora.png": "multifloral-box.webp",
  "Box_Berseem.png": "barseem-box.webp",
};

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
    "  source".padEnd(26) + "→ " + "destination".padEnd(26) + "purana".padStart(9) + "naya".padStart(10),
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

    // 1080 square hi rakhte hain — card `object-contain` use karta hai, to
    // resize karne ki zarurat nahi, bas format badalna hai.
    const buf = await sharp(srcPath)
      .webp({ quality: 82, effort: 6 })
      .toBuffer();

    after += buf.length;

    if (apply) {
      // Backup sirf pehli baar — dobara chalane pe backup ko naye (already
      // badle hue) file se overwrite nahi karna, warna asli purani photo
      // hamesha ke liye chali jaayegi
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
      `  ${src.padEnd(24)} → ${dest.padEnd(26)}${kb(oldSize).padStart(9)}${kb(buf.length).padStart(10)}`,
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
