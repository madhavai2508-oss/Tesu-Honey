import { leafPath, petalBlob } from "./geometry";
import { STROKE_SMALL, type IllustrationProps } from "./constants";

/**
 * Bada mature tree — moti tana, EK khaas moti branch, canopy, aur
 * branch-tips ke paas kuch accent leaves.
 *
 * Jaan-bujh ke: tana aur branch dono `leafPath` se hi bane hain — bas
 * lambe/patle proportions mein. Ek tapered bezier-blob primitive, jo
 * patton se lekar tane tak sab kuch bana raha hai — yahi hai "ek hi
 * consistent visual system," alag-alag shape-generator nahi.
 *
 * PEHLA VERSION sab kuch outline-only tha ("clean line art" ko bahut
 * literally le liya). Render karke dekha to canopy 3 khaali circles
 * jaisa laga aur tana+branch ek doosre ko kaat kar star-burst jaisa —
 * kyunki bina fill ke bade, ek-doosre pe chadhe hue shapes "form" nahi,
 * "wireframe" jaise dikhte hain. Brief khud "clear silhouettes" maangta
 * hai — silhouette ka matlab bhara hua shape hota hai, khaali outline
 * nahi. Ab canopy/tana/branch SOLID fill ke saath hain; sirf chhote
 * accent leaves outline+midrib rehte hain (wo akele hain, overlap nahi
 * karte, isliye line-art unke liye theek chalta hai).
 */
// y 0.6 se 0.38 kiya — us naap pe origin canopy ke andar tha, isliye
// branch ka pehla hissa canopy ke gehre hare rang mein ghul-mil ke
// dikhta hi nahi tha. Ab origin canopy ke NEECHE, khaali background
// mein hai — branch ka ek saaf hissa khula dikhega, phir canopy mein ghusega.
const BRANCH_ORIGIN = { x: 552, y: 780 - 360 * 0.38 };
const BRANCH_ANGLE = -58;
const BRANCH_LENGTH = 300;

/**
 * Branch ke sabse patle sirey ka point — hive/honeycomb yahin baithta hai.
 * Same rotation math jo `leafPath` ke andar hai (angle 0 = upar), taaki
 * ye hamesha branch ke asli tip se match kare, chahe branch ke params
 * (length/angle) baad mein badal jaayein.
 */
export function treeBranchTip() {
  const r = (BRANCH_ANGLE * Math.PI) / 180;
  /* Round karna zaroori hai, sirf saaf-safai ke liye nahi. Math.sin/cos
     server aur client pe alag-alag last-digit float noise de sakte hain
     (alag JS engine build/optimization path) — HeroScene isi return
     value ko seedha JSX attributes mein daalta hai, to bina round kiye
     ye ek asli hydration-mismatch banta hai (React console mein warning,
     kyunki server-rendered aur client-rendered attribute string thodi
     alag nikalti hai). `geometry.ts` ke `fmt()` mein yahi fix pehle se
     hai — yahan bhi wahi 2-decimal rounding lagayi.
  */
  return {
    x: Math.round((BRANCH_ORIGIN.x + BRANCH_LENGTH * Math.sin(r)) * 100) / 100,
    y: Math.round((BRANCH_ORIGIN.y - BRANCH_LENGTH * Math.cos(r)) * 100) / 100,
  };
}

export function Tree({
  className,
  color = "currentColor",
  canopyColor = "#5c6b4a",
}: IllustrationProps & { canopyColor?: string }) {
  const base = { x: 560, y: 780 };

  const trunk = leafPath({ origin: base, angle: 4, length: 360, width: 74, curve: 0.5, midribBulge: 0.5 });

  // Branch — tana ke 62% height se nikalti hai, khaasi moti aur seedhi.
  // Origin/angle/length `treeBranchTip()` ke saath shared constants se
  // aate hain, taaki hive ka position hamesha asli tip se match kare.
  const branch = leafPath({
    origin: BRANCH_ORIGIN,
    angle: BRANCH_ANGLE,
    length: BRANCH_LENGTH,
    width: 46,
    curve: 0.42,
    midribBulge: 0.5,
  });

  const canopyCenter = { x: 620, y: 300 };
  const canopyMain = petalBlob({ origin: canopyCenter, radius: 260, bumps: 16, irregularity: 0.14, seed: 2 });
  const canopySecondary = petalBlob(
    { origin: { x: 460, y: 380 }, radius: 150, bumps: 12, irregularity: 0.16, seed: 7 },
  );
  const canopyThird = petalBlob(
    { origin: { x: 760, y: 360 }, radius: 130, bumps: 12, irregularity: 0.15, seed: 11 },
  );

  // Branch-tip ke paas kuch akele patte — poori canopy patton se nahi
  // bhari, sirf ishaara. Density se pehchaan lagti hai, ginti se nahi.
  const accentLeaves = [
    { origin: { x: 260, y: 470 }, angle: -140, length: 46, width: 22, curve: 0.4 },
    { origin: { x: 300, y: 440 }, angle: -100, length: 40, width: 20, curve: 0.6 },
    { origin: { x: 250, y: 510 }, angle: -170, length: 38, width: 18, curve: 0.5 },
    { origin: { x: 340, y: 400 }, angle: -70, length: 44, width: 21, curve: 0.45 },
    { origin: { x: 210, y: 440 }, angle: -120, length: 34, width: 16, curve: 0.55 },
  ].map((l, i) => {
    const leaf = leafPath(l);
    return (
      <g key={i}>
        <path d={leaf.outline} strokeWidth={STROKE_SMALL} />
        <path d={leaf.midrib} strokeWidth={STROKE_SMALL * 0.5} />
      </g>
    );
  });

  return (
    <svg viewBox="0 0 1200 800" className={className}>
      {/* Canopy — teeno blob EK hi rang mein fill, isliye overlap khud
          ek cohesive mass jaisa dikhta hai. Outline nahi — filled
          silhouette hi "clear silhouette" hai jo brief maangta hai. */}
      <g fill={canopyColor}>
        <path d={canopySecondary} />
        <path d={canopyThird} />
        <path d={canopyMain} />
      </g>

      {/* Tana aur branch — dono filled, canopy ke UPAR nahi (isliye
          canopy ke baad render), taaki jahan wo canopy mein ghuste
          hain wahan bhi saaf dikhein */}
      <path d={trunk.outline} fill={color} />
      <path d={branch.outline} fill={color} />

      {/* Branch-tip accent leaves — chhote, akele, isliye outline+midrib
          line-art theek chalta hai (bade filled mass jaisi confusion
          nahi hoti chhoti akeli shapes mein) */}
      <g fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
        {accentLeaves}
      </g>
    </svg>
  );
}
