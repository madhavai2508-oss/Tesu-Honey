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
/**
 * Which part of the scene to render.
 *
 *   all       the complete scene in one SVG (default — unchanged)
 *   outline   the light, structural strokes: hills, tree outline, branches,
 *             trunks, village, temple, banana plants, cart, woman, birds
 *   texture   the dense hatching: foliage, bark, thatched hut, dirt path,
 *             fields, undergrowth
 *
 * WHY SPLIT IT AT ALL. The corporate gifting page draws this scene in.
 * As one SVG, every animated frame re-records all sixteen paths — about
 * 208,000 characters of path data, most of it the texture — and a
 * mid-range phone drops frames doing it. Stacked as two SVGs, only the
 * outline layer (about a seventh of that) repaints while it draws, and
 * the texture layer fades in as a whole element, which the compositor
 * handles without repainting anything. Same paths, same attributes, same
 * art.
 *
 * Group ids are only emitted for `all`: two stacked layers would
 * otherwise put every id in the document twice. `data-group` is on
 * every group in every mode.
 */
export type RuralSceneLayer = "all" | "outline" | "texture";

export function RuralScene({
  className,
  layer = "all",
}: {
  className?: string;
  layer?: RuralSceneLayer;
}) {
  const INK = "#4a392b";
  const has = (part: "outline" | "texture") => layer === "all" || layer === part;
  /* Group attributes: the id only when the whole scene is one SVG. */
  const g = (name: string) => ({ id: layer === "all" ? name : undefined, "data-group": name });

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
      {has("outline") && (
        <g {...g("mountains")} strokeWidth={0.55} opacity={0.5}>
          <path d={hills()} />
        </g>
      )}

      {/* ── TREE (peeche se aage: kinara → shakha → patte → tana) ──
          Source order is kept inside each layer, so "all" paints exactly
          as before. */}
      <g {...g("tree")}>
        {has("outline") && <path data-part="canopy-outline" d={treeCanopyOutline()} strokeWidth={0.5} opacity={0.9} />}
        {has("outline") && <path data-part="branches" d={treeBranches()} strokeWidth={0.9} opacity={0.8} />}
        {has("texture") && <path data-part="foliage" d={treeFoliage()} strokeWidth={0.52} opacity={0.85} />}
        {has("outline") && <path data-part="trunks" d={treeTrunks()} strokeWidth={1.15} />}
        {has("texture") && <path data-part="bark" d={treeBark()} strokeWidth={0.5} opacity={0.7} />}
      </g>

      {/* ── VILLAGE ────────────────────────────────────── */}
      {has("outline") && (
        <g {...g("village")} strokeWidth={0.72}>
          <path d={villageHouses()} />
        </g>
      )}

      {has("outline") && (
        <g {...g("temple")} strokeWidth={0.8}>
          <path d={temple()} />
        </g>
      )}

      {has("texture") && (
        <g {...g("hut")} strokeWidth={0.78}>
          <path d={thatchedHut()} />
        </g>
      )}

      {has("outline") && (
        <g {...g("banana-plants")} strokeWidth={0.62}>
          <path d={bananaPlants()} />
        </g>
      )}

      {/* ── GROUND / VEGETATION ────────────────────────── */}
      {has("texture") && (
        <g {...g("foreground-details")} strokeWidth={0.5} opacity={0.78}>
          <path d={vegetation()} />
        </g>
      )}

      {has("texture") && (
        <g {...g("path")} strokeWidth={0.5} opacity={0.62}>
          <path d={dirtPath()} />
        </g>
      )}

      {has("texture") && (
        <g {...g("fields")} strokeWidth={0.5} opacity={0.8}>
          <path d={cropField()} />
        </g>
      )}

      {/* ── FIGURES (sabse aage) ───────────────────────── */}
      {has("outline") && (
        <g {...g("bullock-cart")} strokeWidth={0.85}>
          <path d={bullockCart()} />
        </g>
      )}

      {has("outline") && (
        <g {...g("woman")} strokeWidth={0.95}>
          <path d={walkingWoman()} />
        </g>
      )}

      {/* ── SKY ────────────────────────────────────────── */}
      {has("outline") && (
        <g {...g("birds")} strokeWidth={0.7} opacity={0.65}>
          <path d={birds()} />
        </g>
      )}
    </svg>
  );
}
