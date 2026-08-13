import { leafPath, stemPath } from "./geometry";
import { LINE_PROPS, STROKE_SMALL, round2, type IllustrationProps } from "./constants";

/**
 * Barseem — clover. Har node pe TEEN gol patte (trifoliate — clover ki
 * pehchaan), upar ek gol phool jo chhote-chhote floret ovals se bana hai.
 *
 * Leaflets FILLED hain, sirf outline nahi — pehli koshish mein outline
 * leaflets patle/spiky lag rahe the ("gol clover patta" nahi, "teekha
 * blade" jaisa). Solid fill se rounded silhouette turant saaf ho jaata
 * hai, bezier proportions bilkul exact na bhi hon tab bhi.
 */
export function BarseemSprig({ className, color = "currentColor" }: IllustrationProps) {
  const stem = stemPath({ x: 120, y: 224 }, { x: 124, y: 60 }, -0.05);

  const trifoliate = (cx: number, cy: number, size: number, key: number) => {
    const petals = [0, 120, 240].map((rot, i) => {
      const leaf = leafPath({
        origin: { x: cx, y: cy },
        angle: rot,
        length: size,
        width: size,
        curve: 0.5,
        midribBulge: 0.62,
      });
      return <path key={i} d={leaf.outline} />;
    });
    return (
      <g key={key} fill={color} stroke="none">
        {petals}
      </g>
    );
  };

  const nodes = [
    { x: 96, y: 186, size: 26 },
    { x: 150, y: 152, size: 24 },
    { x: 90, y: 118, size: 20 },
  ];

  // Clover phool — chhote lambe floret ek gol sir mein
  const florets = Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2;
    const cx = 124 + Math.cos(a) * 4;
    const cy = 42 + Math.sin(a) * 4;
    const ex = 124 + Math.cos(a) * 15;
    const ey = 42 + Math.sin(a) * 15;
    const rot = round2((a * 180) / Math.PI);
    const mx = round2((cx + ex) / 2);
    const my = round2((cy + ey) / 2);
    return (
      <ellipse
        key={i}
        cx={mx}
        cy={my}
        rx={7}
        ry={2.4}
        transform={`rotate(${rot} ${mx} ${my})`}
        strokeWidth={STROKE_SMALL * 0.6}
      />
    );
  });

  return (
    <svg viewBox="0 0 240 240" className={className} stroke={color} {...LINE_PROPS}>
      <path d={stem} strokeWidth={STROKE_SMALL} />
      {nodes.map((n, i) => (
        <path key={i} d={stemPath({ x: 124, y: n.y + 4 }, n, 0.15)} strokeWidth={STROKE_SMALL * 0.7} />
      ))}
      {nodes.map((n, i) => trifoliate(n.x, n.y, n.size, i))}
      {florets}
    </svg>
  );
}
