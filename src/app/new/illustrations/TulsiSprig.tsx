import { leafPath, stemPath } from "./geometry";
import { LINE_PROPS, STROKE_SMALL, round2, type IllustrationProps } from "./constants";

/**
 * Tulsi — seedhi tana, opposite pairs mein patte (basil ka asli tareeka),
 * upar ek chhota flower spike (buds ki lakeer, jaisa tulsi manjari hota hai).
 */
export function TulsiSprig({ className, color = "currentColor" }: IllustrationProps) {
  const stem = stemPath({ x: 120, y: 220 }, { x: 128, y: 40 }, 0.06);

  // Patton ke jode — neeche se upar, chhote hote hue
  const pairs = [
    { y: 190, len: 46, w: 24 },
    { y: 150, len: 42, w: 22 },
    { y: 112, len: 34, w: 18 },
    { y: 78, len: 24, w: 13 },
  ];

  const leaves = pairs.flatMap((p, i) => {
    const left = leafPath({ origin: { x: 122, y: p.y }, angle: -125, length: p.len, width: p.w, curve: 0.42 });
    const right = leafPath({ origin: { x: 126, y: p.y - 4 }, angle: 55, length: p.len, width: p.w, curve: 0.58 });
    return [
      <path key={`l${i}-out`} d={left.outline} />,
      <path key={`l${i}-mid`} d={left.midrib} strokeWidth={STROKE_SMALL * 0.6} />,
      <path key={`r${i}-out`} d={right.outline} />,
      <path key={`r${i}-mid`} d={right.midrib} strokeWidth={STROKE_SMALL * 0.6} />,
    ];
  });

  // Manjari — buds ki chhoti lakeer, spike ke aas-paas
  const buds = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;
    const y = 40 - t * 26;
    const x = round2(128 + Math.sin(i * 2.4) * 6);
    return <circle key={i} cx={x} cy={y} r={2.6} />;
  });

  return (
    <svg viewBox="0 0 240 240" className={className} stroke={color} {...LINE_PROPS}>
      <path d={stem} strokeWidth={STROKE_SMALL} />
      <path d="M 128 40 L 128 14" strokeWidth={STROKE_SMALL} />
      <g strokeWidth={STROKE_SMALL}>{leaves}</g>
      <g fill={color} stroke="none">
        {buds}
      </g>
    </svg>
  );
}
