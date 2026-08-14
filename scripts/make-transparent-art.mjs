/**
 * `P:\Dihat\assets\*.png` ke line-art ko TRANSPARENT banata hai.
 *
 *   node scripts/make-transparent-art.mjs
 *
 * Kyun chahiye:
 *   Ye assets cream background ke saath aaye hain (#faedde), aur site
 *   ka background #f4eade hai. Farak chhota hai (R mein 6) par flat
 *   rang pe wo saaf dikhta hai — art ke charo taraf ek halka chaukor
 *   ubhar aata hai. Isliye background hata dete hain, taaki art
 *   seedha page ke background pe baithe.
 *
 * Tareeka:
 *   Alpha luminance se banti hai. Line-art gehra sunehra-bhoora hai
 *   (luminance ~110) aur background bahut halka (~239) — beech mein
 *   bada faasla hai, isliye ek soft ramp dono ko saaf alag kar deta
 *   hai. Ramp isliye (hard cutoff nahi) taaki patli lakeeron ke
 *   antialiased kinare bach jaayein; warna line kat-ti hui lagti hai.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = "P:\\Dihat\\assets";
const OUT = join(root, "public", "images", "art");

/** Is se upar poora transparent, is se neeche poora opaque */
const BG_MAX = 236;
const FG_MAX = 200;

const MAP = {
  "bee arrow flower.png": "bee-flight-flowers.webp",
};

async function main() {
  mkdirSync(OUT, { recursive: true });

  for (const [src, dest] of Object.entries(MAP)) {
    const srcPath = join(SOURCE, src);
    if (!existsSync(srcPath)) {
      console.log(`  ${src.padEnd(28)} → MISSING`);
      continue;
    }

    const { data, info } = await sharp(srcPath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

    for (let i = 0; i < info.width * info.height; i++) {
      const o = i * info.channels;
      const lum = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
      let a = 255;
      if (lum >= BG_MAX) a = 0;
      else if (lum > FG_MAX) a = Math.round(((BG_MAX - lum) / (BG_MAX - FG_MAX)) * 255);
      data[o + 3] = Math.min(data[o + 3], a);
    }

    const buf = await sharp(data, {
      raw: { width: info.width, height: info.height, channels: info.channels },
    })
      .trim()
      .webp({ quality: 92, effort: 6, alphaQuality: 100 })
      .toBuffer();

    const m = await sharp(buf).metadata();
    writeFileSync(join(OUT, dest), buf);
    console.log(
      `  ${src.padEnd(28)} → ${dest.padEnd(28)} ${m.width}x${m.height}  ${Math.round(buf.length / 1024)} KB  alpha=${m.hasAlpha}`,
    );
  }

  console.log(`\nlikh diya: ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
