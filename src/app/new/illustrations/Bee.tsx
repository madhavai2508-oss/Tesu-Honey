import { LINE_PROPS, STROKE_SMALL, type IllustrationProps } from "./constants";

/**
 * Ek saadi bee — body FILLED (outline ellipses ek doosre ke upar rakhne
 * se pehli koshish mein bee "circles ka dhera" ban gayi thi). Stripes
 * body ke upar background-rang ki lakeerein hain — "cut into" fill jaisa
 * lagta hai, alag se stroke-only lines banane se zyada saaf.
 */
export function Bee({
  className,
  color = "currentColor",
  bgColor = "#f4eade",
}: IllustrationProps & { bgColor?: string }) {
  return (
    <svg viewBox="0 0 100 70" className={className}>
      {/* Wings — SABSE PEECHE, body ke fill ke neeche unka jod-wala
          hissa chhup jaata hai, sirf bahar wala hissa "wing" jaisa dikhta */}
      <g stroke={color} strokeWidth={STROKE_SMALL * 0.7} {...LINE_PROPS} opacity={0.85}>
        <ellipse cx={46} cy={18} rx={15} ry={10} transform="rotate(-15 46 18)" />
        <ellipse cx={62} cy={18} rx={15} ry={10} transform="rotate(15 62 18)" />
      </g>

      {/* Body — ek filled ellipse */}
      <ellipse cx={54} cy={38} rx={22} ry={15} fill={color} />

      {/* Stripes — background rang, body ke fill ke upar "cut" jaisi */}
      <g stroke={bgColor} strokeWidth={5} fill="none" strokeLinecap="round">
        <path d="M 38 28 Q 54 24, 70 28" />
        <path d="M 36 38 Q 54 34, 72 38" />
        <path d="M 39 48 Q 54 45, 69 48" />
      </g>

      {/* Head + antenna */}
      <circle cx={28} cy={36} r={8} fill={color} />
      <g stroke={color} strokeWidth={STROKE_SMALL * 0.6} fill="none" strokeLinecap="round">
        <path d="M 24 29 Q 18 20, 13 17" />
        <path d="M 30 29 Q 28 19, 26 14" />
      </g>
    </svg>
  );
}
