import { values } from "../honeys";
import { LeafIcon, HiveIcon, FlowerIcon, FarmIcon } from "../illustrations/ValueIcons";

const ICONS = {
  leaf: LeafIcon,
  hive: HiveIcon,
  flower: FlowerIcon,
  farm: FarmIcon,
} as const;

/**
 * Ek value item — icon, uppercase title, do line ki description.
 * Sab kuch centered aur serif — startup ka "features bar" nahi,
 * puraane product catalogue ka panel.
 */
function ValueItem({
  icon,
  title,
  lines,
}: {
  icon: keyof typeof ICONS;
  title: string;
  lines: readonly string[];
}) {
  const Icon = ICONS[icon];
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center px-3 py-5 text-center md:px-4"
      style={{ fontFamily: "var(--dn-font-display)" }}
    >
      <Icon className="mb-2 size-[22px] shrink-0" />
      <p
        className="uppercase"
        style={{
          fontSize: "clamp(10px, 0.82vw, 12px)",
          fontWeight: 600,
          letterSpacing: "0.06em",
          color: "var(--dn-ink)",
        }}
      >
        {title}
      </p>
      <p
        className="mt-1"
        style={{
          fontSize: "clamp(9.5px, 0.76vw, 11.5px)",
          lineHeight: 1.45,
          color: "var(--dn-ink-muted)",
        }}
      >
        {lines.map((l) => (
          <span key={l} className="block">
            {l}
          </span>
        ))}
      </p>
    </div>
  );
}

/**
 * Trust strip — ek patli outlined rounded rectangle, andar chaar
 * barabar column, beech mein patli vertical dividers.
 *
 * Background jaan-bujh ke transparent hai: page ka parchment hi
 * andar se dikhta hai, isliye ye "card" nahi lagta, catalogue ka
 * ek khinche hue frame jaisa lagta hai.
 *
 * Divider container ke upar/neeche border ko CHHUTE NAHI — 70%
 * height ke, vertically centered (reference mein aisa hi hai).
 * Isliye wo `<div>` border ki jagah absolutely positioned hain.
 *
 * Mobile: chaar chhote columns nichodne ki jagah 2×2 grid, jisme ek
 * vertical aur ek horizontal divider hai — outer frame wahi rehta hai.
 */
export function ValuesStrip() {
  return (
    <div
      className="relative grid grid-cols-2 md:flex md:items-stretch"
      style={{
        border: "1px solid var(--dn-border)",
        borderRadius: 8,
        background: "transparent",
      }}
    >
      {values.map((v) => (
        <ValueItem key={v.title} icon={v.icon} title={v.title} lines={v.lines} />
      ))}

      {/* ---- Dividers (desktop): teen vertical lines, 70% height ---- */}
      <div aria-hidden className="pointer-events-none absolute inset-0 hidden md:block">
        {[25, 50, 75].map((pct) => (
          <span
            key={pct}
            className="absolute top-1/2 w-px -translate-y-1/2"
            style={{ left: `${pct}%`, height: "70%", background: "var(--dn-divider)" }}
          />
        ))}
      </div>

      {/* ---- Dividers (mobile 2×2): ek vertical + ek horizontal ---- */}
      <div aria-hidden className="pointer-events-none absolute inset-0 md:hidden">
        <span
          className="absolute left-1/2 top-1/2 w-px -translate-x-1/2 -translate-y-1/2"
          style={{ height: "82%", background: "var(--dn-divider)" }}
        />
        <span
          className="absolute left-1/2 top-1/2 h-px -translate-x-1/2 -translate-y-1/2"
          style={{ width: "88%", background: "var(--dn-divider)" }}
        />
      </div>
    </div>
  );
}
