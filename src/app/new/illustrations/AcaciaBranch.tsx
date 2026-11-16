import { stemPath } from "./geometry";
import { type IllustrationProps } from "./constants";

/**
 * Acacia — patli branch, feathery (bipinnate) leaflets, gol "wattle puff"
 * phool.
 *
 * Pehli koshish mein leaflets khule chevron-lakeerein thi (">" jaisi) aur
 * puff outline+radiating spikes — render karke dekha to leaflets kuch
 * nahi bataate the aur puff "sunburst" jaisa laga, phool nahi. Ab dono
 * FILLED chhote shapes hain — chhoti filled ellipse leaflets ek fern-row
 * mein, aur solid filled circle puff. Chhoti filled shapes bade outline
 * se zyada saaf padhi jaati hain.
 */
export function AcaciaBranch({ className, color = "currentColor" }: IllustrationProps) {
  const branch = stemPath({ x: 210, y: 55 }, { x: 30, y: 190 }, -0.08);

  const nodes = [
    { x: 178, y: 76 },
    { x: 143, y: 103 },
    { x: 108, y: 130 },
    { x: 73, y: 157 },
    { x: 44, y: 179 },
  ];

  // Har node se ek chhoti rachis nikalti hai, uske dono taraf chhoti
  // filled ellipse leaflets — bipinnate compound leaf ka stylised roop
  const leaflets = nodes.flatMap((n, i) => {
    const shapes = [];
    const count = 4;
    for (let r = 0; r < count; r++) {
      const t = r / (count - 1);
      const dist = 8 + t * 22;
      const size = 5.2 - t * 1.2;
      const dy = -6 - t * 4;
      shapes.push(
        <ellipse key={`${i}-${r}-l`} cx={n.x - dist} cy={n.y + dy} rx={size} ry={size * 0.4} transform={`rotate(-22 ${n.x - dist} ${n.y + dy})`} />,
        <ellipse key={`${i}-${r}-r`} cx={n.x - dist} cy={n.y - dy} rx={size} ry={size * 0.4} transform={`rotate(22 ${n.x - dist} ${n.y - dy})`} />,
      );
    }
    return shapes;
  });

  const puffs = [
    { x: 182, y: 62, r: 9 },
    { x: 122, y: 112, r: 7.5 },
    { x: 58, y: 168, r: 8.5 },
  ];

  return (
    <svg viewBox="0 0 240 240" className={className}>
      <path d={branch} fill="none" stroke={color} strokeWidth={3.2} strokeLinecap="round" />
      <g fill={color}>
        {leaflets}
        {puffs.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={p.r} />
        ))}
      </g>
    </svg>
  );
}
