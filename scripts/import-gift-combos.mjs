/*
    Gifting combo photos → site ke assets.

    Source : P:\Dihat\assets\giftings  (15 PNG, ~2.6 MB each)
    Output : public/images/gifting/combos/<comboKey>.webp

    Naam ka anuvaad:
      A = acacia   B = barseem   M = multifloral   T = tulsi

    File ka naam kisi bhi kram mein ho sakta hai ("B+A", "BAM", "ABMT").
    Hum us se akshar nikaal ke slug banate hain, unhe SORT karte hain,
    aur "-" se jodte hain — bilkul wahi `comboKey()` jo cart aur backend
    dono use karte hain (`lib/cart-types.ts`, `Bundle.BuildKey`).
    Isliye "B+A" aur "A+B" dono ek hi file pe pahunchte hain, aur wahi
    key database ke bundle se milti hai.

    NAYA folder (`combos/`) JAAN-BUJH KE — purani `gifting/*.webp` ko
    upar se nahi likha. Wo purani live site abhi bhi use kar rahi hai,
    aur is project mein file overwrite karne se browser/CDN purani
    photo cache se dete rehte hain (dekho public/images/README.md).

        node scripts/import-gift-combos.mjs
*/
import sharp from "sharp";
import { readdirSync, mkdirSync } from "node:fs";
import path from "node:path";

const SRC = "P:/Dihat/assets/giftings";
const OUT = "public/images/gifting/combos";

const LETTER = { A: "acacia", B: "barseem", M: "multifloral", T: "tulsi" };

/** Card pe ~250px chaudi dikhti hai; 900px 2x/3x screens ke liye kaafi */
const WIDTH = 900;

mkdirSync(OUT, { recursive: true });

const files = readdirSync(SRC).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
const seen = new Map();
let bytesIn = 0;
let bytesOut = 0;

for (const file of files) {
  const stem = path.parse(file).name.toUpperCase();
  const letters = [...stem].filter((c) => LETTER[c]);

  if (letters.length === 0) {
    console.warn(`  SKIP ${file} — koi A/B/M/T nahi mila`);
    continue;
  }

  const slugs = [...new Set(letters.map((c) => LETTER[c]))].sort();
  const key = slugs.join("-");

  if (seen.has(key)) {
    console.warn(`  SKIP ${file} — "${key}" pehle hi ${seen.get(key)} se aa chuka`);
    continue;
  }
  seen.set(key, file);

  const src = path.join(SRC, file);
  const dst = path.join(OUT, `${key}.webp`);

  const meta = await sharp(src).metadata();
  const info = await sharp(src)
    /* `.trim()` NAHI. Ye photos studio shots hain jinme jaan-bujh ke
       chaaron taraf hashiya hai; trim karne se har combo alag naap ka
       ho jaata aur cards mein ek jaisa nahi dikhta. */
    .resize({ width: WIDTH, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(dst);

  const inSize = (await sharp(src).metadata()).size ?? 0;
  bytesIn += inSize;
  bytesOut += info.size;

  console.log(
    `  ${file.padEnd(10)} → ${key.padEnd(34)} ${meta.width}x${meta.height} → ${info.width}x${info.height}  ${Math.round(info.size / 1024)} KB`,
  );
}

console.log(`\n${seen.size} combos imported into ${OUT}`);
console.log(`total ${Math.round(bytesOut / 1024)} KB (source was ${Math.round(bytesIn / 1024 / 1024)} MB)`);

/* Jo 15 combination hone chahiye — kuch chhoot gaya to abhi pata chale,
   baad mein khaali card dekh ke nahi */
const EXPECTED = 15;
if (seen.size !== EXPECTED) {
  console.warn(`\nWARNING: ${EXPECTED} chahiye the, ${seen.size} mile.`);
  process.exitCode = 1;
}
