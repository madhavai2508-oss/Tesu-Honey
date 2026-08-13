import {
  treeCanopyOutline,
  treeFoliage,
  treeBranches,
  treeTrunks,
  treeBark,
} from "./rural/tree";
import { hills, villageHouses, temple, birds } from "./rural/village";
import { bullockCart, walkingWoman } from "./rural/figures";
import {
  thatchedHut,
  bananaPlants,
  cropField,
  dirtPath,
  vegetation,
} from "./rural/landscape";

/**
 * ─────────────────────────────────────────────────────────────
 *  RURAL SCENE — gaon ka poora drishya, engraved pen-and-ink style
 * ─────────────────────────────────────────────────────────────
 *  Reference ke hisaab se layout (viewBox 1000×560):
 *
 *    baayein ~0–290   →  JAAN-BUJH KE khaali (hero text yahan
 *                        baithta hai; niyam: text kabhi artwork ke
 *                        upar nahi)
 *    ped              →  x 300–670,  canopy y 80–320
 *    gaon ke ghar     →  x 430–730,  horizon pe
 *    mandir           →  x 700–790  (sabse ooncha dhaancha)
 *    chhappar ghar    →  x 790–890
 *    kele ke ped      →  x 900–1000 (kinare se bahar bhi)
 *    bail-gaadi       →  x 545–680, y 355–405
 *    aurat            →  x 305–340, y 340–445 (foreground, isliye badi)
 *    khet             →  x 500–1000, y 384–552 (neeche-daayein)
 *    raasta           →  neeche-baayein se gaon tak
 *
 *  STROKE WEIGHTS — teen tier. Engraving mein sab ek hi motai ka
 *  nahi hota; asli pen-work mein aage ki cheezein moti aur door ki
 *  patli hoti hain. Isse depth aata hai.
 *    1.15  →  foreground silhouettes (aurat, gaadi, tana)
 *    0.85  →  mid-ground dhaanche (ghar, mandir, hut)
 *    0.55  →  texture (patte, hatching, khet, pual)
 *
 *  Sab kuch procedural hai (dekho `engraving.ts`) — seeded, isliye
 *  server aur client pe bilkul same output, aur hydration safe.
 */
export function RuralScene({ className }: { className?: string }) {
  const INK = "#4a392b";

  return (
    <svg
      viewBox="0 0 1000 560"
      className={className}
      fill="none"
      stroke={INK}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      /* Ye artwork sajावट hai — screen reader ke liye page ka matlab
         hero ke text se aata hai, isliye aria-hidden. */
    >
      {/* ── BACKGROUND ─────────────────────────────────── */}
      <g id="mountains" strokeWidth={0.55} opacity={0.5}>
        <path d={hills()} />
      </g>

      {/* ── TREE (peeche se aage: kinara → shakha → patte → tana) ── */}
      <g id="tree">
        <path d={treeCanopyOutline()} strokeWidth={0.5} opacity={0.9} />
        <path d={treeBranches()} strokeWidth={0.9} opacity={0.8} />
        <path d={treeFoliage()} strokeWidth={0.52} opacity={0.85} />
        <path d={treeTrunks()} strokeWidth={1.15} />
        <path d={treeBark()} strokeWidth={0.5} opacity={0.7} />
      </g>

      {/* ── VILLAGE ────────────────────────────────────── */}
      <g id="village" strokeWidth={0.72}>
        <path d={villageHouses()} />
      </g>

      <g id="temple" strokeWidth={0.8}>
        <path d={temple()} />
      </g>

      <g id="hut" strokeWidth={0.78}>
        <path d={thatchedHut()} />
      </g>

      <g id="banana-plants" strokeWidth={0.62}>
        <path d={bananaPlants()} />
      </g>

      {/* ── GROUND / VEGETATION ────────────────────────── */}
      <g id="foreground-details" strokeWidth={0.5} opacity={0.78}>
        <path d={vegetation()} />
      </g>

      <g id="path" strokeWidth={0.5} opacity={0.62}>
        <path d={dirtPath()} />
      </g>

      <g id="fields" strokeWidth={0.5} opacity={0.8}>
        <path d={cropField()} />
      </g>

      {/* ── FIGURES (sabse aage) ───────────────────────── */}
      <g id="bullock-cart" strokeWidth={0.85}>
        <path d={bullockCart()} />
      </g>

      <g id="woman" strokeWidth={0.95}>
        <path d={walkingWoman()} />
      </g>

      {/* ── SKY ────────────────────────────────────────── */}
      <g id="birds" strokeWidth={0.7} opacity={0.65}>
        <path d={birds()} />
      </g>
    </svg>
  );
}
