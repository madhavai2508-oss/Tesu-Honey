import { LINE_PROPS, STROKE_SMALL, round2, type IllustrationProps } from "./constants";

/**
 * 7 hexagon ka "flower" cluster — 1 beech mein, 6 uske charo taraf.
 * Poori honeycomb grid banane ki zaroorat nahi, ye ek chunk hi kaafi
 * hai "honeycomb" bataane ke liye, aur icon size pe bhi saaf dikhta hai.
 *
 * Cell states — yahi ek jagah hai poore illustration system mein jahan
 * color bharta hai (honey literally isi rang ka hota hai, isliye yahan
 * gold/amber "restrained" nahi rehta to sahi bhi nahi lagta):
 *   empty   → sirf outline
 *   partial → neeche aadha bhara (clip-path se)
 *   full    → poora bhara
 */
type CellState = "empty" | "partial" | "full";

const DEFAULT_STATES: CellState[] = ["empty", "full", "partial", "empty", "full", "empty", "partial"];

function hexPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (i * 60 * Math.PI) / 180;
    return `${round2(cx + r * Math.cos(a))},${round2(cy + r * Math.sin(a))}`;
  }).join(" ");
}

export function HoneycombCluster({
  className,
  color = "currentColor",
  fillColor = "#c8a24b",
  states = DEFAULT_STATES,
}: IllustrationProps & { fillColor?: string; states?: CellState[] }) {
  const R = 34;
  const dx = R * 1.5;
  // round2 yahin, source pe — isse neeche `centers` aur `<rect>` dono
  // clean numbers pe kaam karte hain, har jagah alag se round nahi karna
  const dy = round2((Math.sqrt(3) / 2) * R);
  const centers = [
    { x: 0, y: 0 },
    { x: dx, y: -dy },
    { x: dx, y: dy },
    { x: 0, y: Math.sqrt(3) * R },
    { x: -dx, y: dy },
    { x: -dx, y: -dy },
    { x: 0, y: -Math.sqrt(3) * R },
  ];

  const cx0 = 140;
  const cy0 = 120;

  return (
    <svg viewBox="0 0 280 240" className={className}>
      <defs>
        {centers.map((c, i) => (
          <clipPath key={i} id={`hc-clip-${i}`}>
            <rect x={cx0 + c.x - R} y={cy0 + c.y} width={R * 2} height={R} />
          </clipPath>
        ))}
      </defs>

      {centers.map((c, i) => {
        const state = states[i] ?? "empty";
        const pts = hexPoints(cx0 + c.x, cy0 + c.y, R);
        return (
          <g key={i}>
            {state === "full" && <polygon points={pts} fill={fillColor} stroke="none" />}
            {state === "partial" && (
              <polygon points={pts} fill={fillColor} stroke="none" clipPath={`url(#hc-clip-${i})`} />
            )}
            <polygon
              points={pts}
              stroke={color}
              strokeWidth={STROKE_SMALL}
              {...LINE_PROPS}
            />
          </g>
        );
      })}
    </svg>
  );
}
