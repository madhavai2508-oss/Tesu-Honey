/**
 * Jar shots (125 g / 225 g / 400 g) ko TRANSPARENT webp mein badalta hai.
 *
 *   node scripts/make-transparent-jars.mjs
 *
 * Source: P:\Websites\Dihat\new images\[Dihat ]<size>g <Variety>.png
 * Output: public/images/products/transparent/<slug>-<size>g-bottle.webp
 *
 * DO TARAH KI FILE AATI HAI — script khud pehchaan leti hai:
 *
 *   1. PEHLE SE KATI HUI (abhi 400 g wali aisi hain)
 *      Background pehle se transparent. Kuch keying NAHI karni —
 *      seedha trim karke webp bana do. Chhedenge to nuksan hi hoga.
 *
 *   2. BINA KATI (abhi 125 g aur 225 g aisi hain)
 *      Safed background chipka hua hai (alpha ~253), sirf gol kone
 *      transparent hain. Inpe kinaron se flood fill chalti hai.
 *
 *   Pehchaan ka tareeka: poori tasveer mein kitne pixel bilkul
 *   transparent hain. 25% se zyada → pehle se kati hui.
 *
 * KYUN FLOOD FILL, luminance ramp nahi:
 *   `make-transparent-bottles.mjs` box ke liye luminance ramp use karta
 *   hai. Yahan wo CHALTA NAHI — in shots mein LABEL bhi lagbhag safed
 *   hai, to ramp label ke kinare bhi kha jaata hai, yaani jar ke beech
 *   mein chhed. Flood fill sirf wo cheez hataati hai jo BAAHAR se judi
 *   hai; label andar band hai, isliye bach jaata hai.
 *
 * SAVDHAANI — sharp ka single-channel raw:
 *   `sharp(buf, { raw: { channels: 1 } }).blur().raw().toBuffer()`
 *   wapas 3 CHANNEL deta hai, 1 nahi. Seedha `out[i]` padhoge to har
 *   pixel galat jagah se aayega aur dhakkan gayab ho jaayega (ye asli
 *   mein hua tha). Isliye neeche stride naap kar padha jaata hai.
 */
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = "P:\\Websites\\Dihat\\new images";
const OUT = join(root, "public", "images", "products", "transparent");

/** Photo ke naam ki variety → site ka slug. "mutiflora" photographer ki
    typo hai, usko bhi yahin sambhaal liya. */
const SLUG = {
  acacia: "acacia",
  berseem: "barseem",
  multiflora: "multifloral",
  mutiflora: "multifloral",
  tulsi: "tulsi",
};

/** Background se itni doori tak ka rang "background" maana jaata hai. */
const TOLERANCE = 26;

/** Itne se zyada pixel pehle se transparent → file pehle se kati hui hai. */
const ALREADY_CUT = 0.25;

async function load(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, W: info.width, H: info.height, C: info.channels };
}

function clearFraction({ data, W, H, C }) {
  let clear = 0;
  for (let i = 0; i < W * H; i++) if (data[i * C + 3] < 5) clear++;
  return clear / (W * H);
}

async function keyOut({ data, W, H, C }) {
  /* Seed: kinare ka pehla AISA pixel jo transparent nahi hai. Kone
     transparent ho sakte hain (gol kone), isliye seedha pixel 0 nahi
     liya jaa sakta. */
  let seed = null;
  for (let x = 0; x < W && !seed; x++) {
    const i = Math.round(H / 2) * W + x;
    if (data[i * C + 3] > 250) seed = [data[i * C], data[i * C + 1], data[i * C + 2]];
  }
  if (!seed) return { data, changed: false };

  const isBackground = (i) => {
    if (data[i * C + 3] < 5) return true; // pehle se transparent
    const dr = data[i * C] - seed[0];
    const dg = data[i * C + 1] - seed[1];
    const db = data[i * C + 2] - seed[2];
    return Math.sqrt(dr * dr + dg * dg + db * db) <= TOLERANCE;
  };

  const mask = new Uint8Array(W * H);
  const stack = [];
  for (let x = 0; x < W; x++) stack.push(x, 0, x, H - 1);
  for (let y = 0; y < H; y++) stack.push(0, y, W - 1, y);

  while (stack.length) {
    const y = stack.pop();
    const x = stack.pop();
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const i = y * W + x;
    if (mask[i] || !isBackground(i)) continue;
    mask[i] = 1;
    stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
  }

  /* Kinare feather karo — bina iske kaanch ka kinara aari jaisa lagta hai. */
  const hard = Buffer.alloc(W * H);
  for (let i = 0; i < W * H; i++) hard[i] = mask[i] ? 0 : 255;
  const blurred = await sharp(hard, { raw: { width: W, height: H, channels: 1 } })
    .blur(1.1)
    .raw()
    .toBuffer();

  const stride = blurred.length / (W * H); // 1 nahi, 3 aata hai — upar wala note dekho
  for (let i = 0; i < W * H; i++) data[i * C + 3] = Math.min(data[i * C + 3], blurred[i * stride]);

  return { data, changed: true };
}

if (!existsSync(SOURCE)) {
  console.error(`Source nahi mila: ${SOURCE}`);
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

const files = readdirSync(SOURCE)
  .filter((f) => f.toLowerCase().endsWith(".png"))
  /* "125g Bottles TBG.png" chaaron jar ka group shot hai, kisi ek
     product ki photo nahi — use chhod do. */
  .filter((f) => !/bottles/i.test(f))
  .sort();

let done = 0;

for (const file of files) {
  const match = file.match(/(?:dihat\s+)?(\d+)\s*g\s+(\w+)\.png$/i);
  if (!match) {
    console.warn(`chhoda (naam samajh nahi aaya): ${file}`);
    continue;
  }
  const [, size, varietyRaw] = match;
  const slug = SLUG[varietyRaw.toLowerCase()];
  if (!slug) {
    console.warn(`chhoda (variety unknown): ${file}`);
    continue;
  }

  const img = await load(join(SOURCE, file));
  const before = clearFraction(img);
  const alreadyCut = before > ALREADY_CUT;
  if (!alreadyCut) await keyOut(img);

  const out = join(OUT, `${slug}-${size}g-bottle.webp`);
  await sharp(img.data, { raw: { width: img.W, height: img.H, channels: img.C } })
    .trim()
    .webp({ quality: 90 })
    .toFile(out);

  const meta = await sharp(out).metadata();
  const kb = (statSync(out).size / 1024).toFixed(0);
  console.log(
    `${`${slug}-${size}g`.padEnd(22)} ${String(meta.width).padStart(4)}x${String(meta.height).padEnd(4)}  ` +
      `${alreadyCut ? "pehle se kati" : "flood fill ki "}  ${kb}KB`,
  );
  done++;
}

console.log(`\n${done} jar transparent ho gaye → ${OUT}`);
