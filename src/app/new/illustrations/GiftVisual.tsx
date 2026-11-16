import Image from "next/image";
import { makeRng, rand, Q, L, poly } from "./engraving";
import { brandName, brandTagline } from "../landing-content";

/**
 * ─────────────────────────────────────────────────────────────
 *  GIFT SET — khula kraft box + do jar + tirchha dhakkan
 * ─────────────────────────────────────────────────────────────
 *  Project mein pehle se `public/images/gifting/*.webp` hain, par wo
 *  PURANE TESU brand ke hain (aur rakhi wale cellophane pack hain,
 *  kraft gift box nahi). Unhe lagane ka matlab hota naye site pe
 *  purana branding wapas le aana — isliye use nahi kiye.
 *
 *  Iski jagah: ASLI Dihat jar ki photos (transparent) + kraft box
 *  aur dhakkan CUSTOM SVG line-art mein. Isse do faayde:
 *    1. packaging poori tarah is brand ki hai (koi stock art nahi)
 *    2. line-art wahi bhasha bolta hai jo hero aur baaki site bolti hai
 *
 *  Layering (peeche se aage) — isi wajah se do alag SVG hain:
 *    dhakkan → box ka peechla hissa + bhusa → JAR (img) → box ka
 *    aagla panel
 *  Jar ke neeche ka hissa aage wale panel ke peeche chhup jaata hai,
 *  isliye wo sach mein "box ke andar" lagta hai.
 */

/** Kraft paper ka rang — banner ke cream se thoda gehra, usi warm family mein */
const KRAFT = "#d8c2a0";
/** Box ke ANDAR ka gehra tone — depth ke liye, naya rang nahi */
const KRAFT_SHADE = "#c0a680";

/** Bhusa / shredded paper — box ke andar */
function straw(): string {
  const rng = makeRng(7711);
  const d: string[] = [];
  for (let i = 0; i < 90; i++) {
    const x = rand(rng, 132, 330);
    const y = rand(rng, 150, 176);
    const len = rand(rng, 6, 16);
    const a = rand(rng, -0.9, 0.9);
    d.push(Q(x, y, x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.5 - 2, x + Math.cos(a) * len, y + Math.sin(a) * len));
  }
  return d.join("");
}

/** Dhakkan pe chhapi hui gaon ki chhoti line-drawing */
function lidScene(): string {
  const d: string[] = [];
  // Pahaadi
  d.push(Q(18, 60, 52, 40, 92, 58));
  d.push(Q(70, 58, 104, 42, 142, 60));
  // Ghar
  const houses: Array<[number, number, number]> = [
    [44, 60, 15],
    [66, 60, 12],
    [96, 60, 14],
  ];
  for (const [hx, hy, hw] of houses) {
    d.push(L(hx, hy, hx, hy - hw * 0.55));
    d.push(L(hx + hw, hy, hx + hw, hy - hw * 0.55));
    d.push(poly([[hx - 2, hy - hw * 0.55], [hx + hw / 2, hy - hw], [hx + hw + 2, hy - hw * 0.55]]));
  }
  // Mandir
  d.push(L(118, 60, 118, 44));
  d.push(L(132, 60, 132, 44));
  d.push(poly([[118, 44], [125, 26], [132, 44]]));
  d.push(L(125, 26, 125, 20));
  // Ped
  d.push(L(30, 60, 30, 46));
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    d.push(L(30 + Math.cos(a) * 4, 44 + Math.sin(a) * 4, 30 + Math.cos(a) * 8, 44 + Math.sin(a) * 7));
  }
  // Khet ki lakeerein
  d.push(Q(14, 66, 76, 70, 146, 65));
  d.push(Q(14, 71, 76, 75, 146, 70));
  return d.join("");
}

export function GiftVisual({ className }: { className?: string }) {
  return (
    <div className={className}>
      <div className="relative aspect-[460/300] w-full">
        {/* ---- PEECHE: tirchha dhakkan + box ka peechla hissa ---- */}
        <svg
          viewBox="0 0 460 300"
          className="absolute inset-0 h-full w-full"
          aria-hidden
        >
          {/* --- Dhakkan (lid) — halka tirchha, box ke peeche-daayein --- */}
          <g transform="rotate(9 300 130)">
            <rect x={214} y={44} width={176} height={132} rx={4} fill={KRAFT} stroke="var(--dn-line)" strokeWidth={1} />
            {/* Dhakkan ki motai */}
            <path d="M214 176 L214 186 Q302 194 390 186 L390 176" fill={KRAFT} stroke="var(--dn-line)" strokeWidth={1} />
            {/* Brand */}
            <text
              x={302}
              y={78}
              textAnchor="middle"
              style={{ fontFamily: "var(--dn-font-display)", fontSize: 26, fill: "var(--dn-line)" }}
            >
              {brandName}
            </text>
            <text
              x={302}
              y={92}
              textAnchor="middle"
              style={{ fontFamily: "var(--dn-font-display)", fontSize: 7.5, letterSpacing: "0.08em", fill: "var(--dn-line)" }}
            >
              {brandTagline}
            </text>
            {/* Chhoti gaon ki drawing */}
            <g transform="translate(226 88) scale(0.98)" fill="none" stroke="var(--dn-line)" strokeWidth={0.7} strokeLinecap="round" opacity={0.85}>
              <path d={lidScene()} />
            </g>
          </g>

          {/* --- Box ka peechla panel + andar ka gehra hissa --- */}
          <g transform="rotate(-5 230 200)">
            {/* Peechhe ki deewar */}
            <path
              d="M120 150 L120 262 Q230 276 342 262 L342 150 Q230 138 120 150 Z"
              fill={KRAFT}
              stroke="var(--dn-line)"
              strokeWidth={1.1}
            />
            {/* Box ke andar ka gehra hissa — yahi "khula hua" ehsaas
                deta hai. Bina iske box ek chapta gatta lagta tha. */}
            <path
              d="M132 156 Q230 170 330 156 L330 196 Q230 210 132 196 Z"
              fill={KRAFT_SHADE}
              stroke="none"
            />
            <path d="M120 150 Q230 164 342 150" fill="none" stroke="var(--dn-line)" strokeWidth={1} opacity={0.75} />
            {/* Andar ki deewar ka kinara — do chhoti vertical lakeerein */}
            <path d="M132 156 L132 196" fill="none" stroke="var(--dn-line)" strokeWidth={0.7} opacity={0.5} />
            <path d="M330 156 L330 196" fill="none" stroke="var(--dn-line)" strokeWidth={0.7} opacity={0.5} />
            {/* Bhusa */}
            <g fill="none" stroke="var(--dn-line)" strokeWidth={0.6} strokeLinecap="round" opacity={0.75}>
              <path d={straw()} />
            </g>
          </g>
        </svg>

        {/* ---- BEECH MEIN: do asli Dihat jar ---- */}
        <div className="absolute inset-0" style={{ transform: "rotate(-5deg)" }}>
          <div className="absolute left-[30%] top-[26%] h-[46%] w-[19%]">
            <Image
              src="/images/products/transparent/acacia-bottle.webp"
              alt="Acacia honey"
              fill
              sizes="140px"
              className="object-contain drop-shadow-[0_3px_5px_rgba(50,35,20,0.10)]"
            />
          </div>
          <div className="absolute left-[48%] top-[25%] h-[47%] w-[19%]">
            <Image
              src="/images/products/transparent/multifloral-bottle.webp"
              alt="Multifloral honey"
              fill
              sizes="140px"
              className="object-contain drop-shadow-[0_3px_5px_rgba(50,35,20,0.10)]"
            />
          </div>
        </div>

        {/* ---- AAGE: box ka aagla panel — jar ka neeche ka hissa dhak deta hai ---- */}
        <svg viewBox="0 0 460 300" className="absolute inset-0 h-full w-full" aria-hidden>
          <g transform="rotate(-5 230 200)">
            <path
              d="M120 196 Q230 210 342 196 L342 262 Q230 276 120 262 Z"
              fill={KRAFT}
              stroke="var(--dn-line)"
              strokeWidth={1.1}
            />
            {/* Panel ka kinara aur lakdi jaisi lakeerein */}
            <path d="M120 196 Q230 210 342 196" fill="none" stroke="var(--dn-line)" strokeWidth={1} />
            <g fill="none" stroke="var(--dn-line)" strokeWidth={0.5} opacity={0.45}>
              <path d="M150 202 Q230 216 320 202" />
              <path d="M136 240 Q230 254 330 240" />
            </g>
            {/* Ribbon — do patli lakeerein */}
            <g fill="none" stroke="var(--dn-line)" strokeWidth={0.9} opacity={0.7}>
              <path d="M214 202 L214 270" />
              <path d="M226 203 L226 271" />
            </g>
          </g>
        </svg>
      </div>
    </div>
  );
}
