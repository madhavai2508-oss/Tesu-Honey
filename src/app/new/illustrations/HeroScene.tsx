import { Tree, treeBranchTip } from "./Tree";
import { HoneycombCluster } from "./HoneycombCluster";
import { WildflowerCluster } from "./WildflowerCluster";
import { Bee } from "./Bee";

/**
 * ─────────────────────────────────────────────────────────────
 *  HERO PLACEHOLDER SCENE
 * ─────────────────────────────────────────────────────────────
 *  User apna asli hero video/animation ALAG se banwa rahe hain — ye
 *  sirf uski jagah reserve karne ke liye hai, taaki page ka layout
 *  final ho sake. Jab asli video aaye, isi component ki jagah <video>
 *  daal dena — layout ke aas-paas kuch badalne ki zaroorat nahi.
 *
 *  Brief mein jo scene bataya gaya tha wahi bana hai: bada tree, ek
 *  khaas moti branch, hive us branch pe, honeycomb cells mixed
 *  (full/partial/empty), neeche phool-patti, aur bees flowers→tree→hive
 *  ke beech.
 *
 *  Sab ek hi illustration system se — Tree, HoneycombCluster,
 *  WildflowerCluster, Bee — jo pehle se ban chuke hain. Yahan sirf
 *  compose kiya hai, koi naya shape nahi banaya.
 * ─────────────────────────────────────────────────────────────
 */
export function HeroScene({ className }: { className?: string }) {
  const tip = treeBranchTip();
  // Hive tip ke thoda NEECHE latakta hai — branch pe baitha hua nahi,
  // ussi se juda hua par apna weight neeche khींchta hai
  const hiveW = 190;
  const hiveH = 163;
  const hiveX = tip.x - hiveW / 2 + 10;
  const hiveY = tip.y - 18;

  return (
    <svg viewBox="0 0 1200 920" className={className}>
      {/* Bahut halki door ki pahaadiyaan — depth ka ishaara, kuch zyada nahi */}
      <path
        d="M -20 420 L 160 300 L 340 400 L 520 280 L 720 390 L 900 260 L 1100 380 L 1220 320 L 1220 500 L -20 500 Z"
        fill="#2a2118"
        opacity={0.06}
      />

      {/* Tana + branch + canopy */}
      <svg x={0} y={0} width={1200} height={800} viewBox="0 0 1200 800">
        <Tree color="#2a2118" canopyColor="#5c6b4a" />
      </svg>

      {/* Hive — branch tip pe, honeycomb ka wahi 7-cell chunk jo icon
          version mein bhi hai. Chhota drop-line jodta hai branch se hive tak */}
      <line
        x1={tip.x}
        y1={tip.y - 6}
        x2={tip.x}
        y2={hiveY + 8}
        stroke="#2a2118"
        strokeWidth={4}
        strokeLinecap="round"
      />
      <svg x={hiveX} y={hiveY} width={hiveW} height={hiveH} viewBox="0 0 280 240">
        <HoneycombCluster color="#2a2118" fillColor="#c8a24b" />
      </svg>

      {/* Zameen ki lakeer */}
      <path
        d="M -20 860 Q 300 840, 600 855 T 1220 850 L 1220 920 L -20 920 Z"
        fill="#efe3d1"
        opacity={0.5}
      />
      <path d="M -20 860 Q 300 840, 600 855 T 1220 850" fill="none" stroke="#2a2118" strokeWidth={2.5} opacity={0.3} />

      {/* Neeche phool-patti — do cluster, alag tone, meadow jaisa mix */}
      <svg x={40} y={660} width={230} height={230} viewBox="0 0 240 240">
        <WildflowerCluster color="#b25e3c" />
      </svg>
      <svg x={920} y={670} width={220} height={220} viewBox="0 0 240 240">
        <WildflowerCluster color="#5c6b4a" />
      </svg>

      {/* Bees — flowers → tree → hive ke raaste pe teen jagah.
          Abhi static hain; GSAP step mein inhe udta hua banayenge. */}
      <g>
        <svg x={150} y={640} width={46} height={32} viewBox="0 0 100 70">
          <Bee color="#2a2118" bgColor="#f4eade" />
        </svg>
        <svg x={430} y={520} width={40} height={28} viewBox="0 0 100 70">
          <Bee color="#2a2118" bgColor="#f4eade" />
        </svg>
        <svg x={tip.x - 60} y={tip.y - 70} width={44} height={31} viewBox="0 0 100 70">
          <Bee color="#2a2118" bgColor="#f4eade" />
        </svg>
      </g>
    </svg>
  );
}
