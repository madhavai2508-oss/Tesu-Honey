import { stemPath } from "./geometry";
import { LINE_PROPS, STROKE_SMALL, round2, type IllustrationProps } from "./constants";

/**
 * Multiflora — "jo bhi us mahine phool raha ho" — isliye ek hi phool ki
 * jagah alag-alag height ke 3 tane, har ek ka apna chhota daisy-style
 * phool. Meadow jaisa mix, single-species jaisa nahi.
 */
export function WildflowerCluster({ className, color = "currentColor" }: IllustrationProps) {
  const stems = [
    { base: { x: 70, y: 224 }, top: { x: 78, y: 70 }, petals: 8, r: 20 },
    { base: { x: 122, y: 224 }, top: { x: 116, y: 30 }, petals: 6, r: 16 },
    { base: { x: 172, y: 224 }, top: { x: 180, y: 96 }, petals: 7, r: 18 },
  ];

  const flower = (cx: number, cy: number, petals: number, r: number, key: number) => {
    const petalShapes = Array.from({ length: petals }, (_, i) => {
      const a = (i / petals) * Math.PI * 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      const rot = round2((a * 180) / Math.PI);
      const mx = round2((cx + px) / 2);
      const my = round2((cy + py) / 2);
      return (
        <ellipse
          key={i}
          cx={mx}
          cy={my}
          rx={r * 0.62}
          ry={r * 0.34}
          transform={`rotate(${rot} ${mx} ${my})`}
        />
      );
    });
    return (
      <g key={key} strokeWidth={STROKE_SMALL * 0.75}>
        {petalShapes}
        <circle cx={cx} cy={cy} r={r * 0.3} strokeWidth={STROKE_SMALL} />
      </g>
    );
  };

  // Chhoti ghaas — patton ke bina, sirf zameen ka texture
  const grass = Array.from({ length: 6 }, (_, i) => {
    const x = 20 + i * 38;
    return (
      <path
        key={i}
        d={stemPath({ x, y: 224 }, { x: x + (i % 2 ? 8 : -8), y: 198 }, 0.3)}
        strokeWidth={STROKE_SMALL * 0.6}
      />
    );
  });

  return (
    <svg viewBox="0 0 240 240" className={className} stroke={color} {...LINE_PROPS}>
      <line x1={16} y1={224} x2={224} y2={224} strokeWidth={STROKE_SMALL * 0.6} opacity={0.4} />
      {grass}
      {stems.map((s, i) => (
        <path key={i} d={stemPath(s.base, s.top, 0.08)} strokeWidth={STROKE_SMALL} />
      ))}
      {stems.map((s, i) => flower(s.top.x, s.top.y, s.petals, s.r, i))}
    </svg>
  );
}
