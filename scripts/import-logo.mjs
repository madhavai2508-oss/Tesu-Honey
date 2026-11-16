/*
    Brand logo import — `P:\Dihat\IMAGES\dihat_logo_Vec.png` se site tak.

    Source file mein wordmark ke charo taraf kaafi transparent hashiya
    hai. Use waise ka waisa laga dein to har jagah logo apne dabbe mein
    chhota dikhta hai aur uski nap-taul (baaki cheezon se doori) galat
    ho jaati hai. Isliye pehle `.trim()` — sirf asli pixels bachte hain.

    NAYA filename JAAN-BUJH KE (`dihat-logo-v2.png`).
    Purani file ko upar se likh dena is project mein pehle bhi fail ho
    chuka hai: browser aur CDN dono purani photo cache se dete rehte
    hain, aur "logo badla hi nahi" wala bug ghanton kha jaata hai.
    Dekho `public/images/README.md`.

        node scripts/import-logo.mjs
*/
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const SOURCE = "P:/Dihat/IMAGES/dihat_logo_Vec.png";
const OUT_DIR = "public/images";
const OUT = `${OUT_DIR}/dihat-logo-v2.png`;

/* Header pe logo zyada se zyada ~200px chauda dikhta hai; 1600px
   source rakhne se 2x/3x screens pe bhi crisp rehta hai aur file
   phir bhi chhoti. */
const WIDTH = 1600;

await mkdir(OUT_DIR, { recursive: true });

const trimmed = sharp(SOURCE).trim();
const { width, height } = await trimmed.toBuffer({ resolveWithObject: true }).then(
  ({ info }) => info,
);

await sharp(SOURCE)
  .trim()
  .resize({ width: WIDTH, withoutEnlargement: true })
  .png({ compressionLevel: 9 })
  .toFile(OUT);

const out = await sharp(OUT).metadata();
console.log(`source   ${(await sharp(SOURCE).metadata()).width}x${(await sharp(SOURCE).metadata()).height}`);
console.log(`trimmed  ${width}x${height}`);
console.log(`written  ${OUT}  ${out.width}x${out.height}  alpha:${out.hasAlpha}`);
console.log(`\nJSX mein yahi naap do: width={${out.width}} height={${out.height}}`);
