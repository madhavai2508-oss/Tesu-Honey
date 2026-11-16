import Image from "next/image";

import { HONEYS } from "../../gift-types";

/**
 * The gift box, as it is being filled.
 *
 * A tray with four compartments, one for each Dihat honey. A compartment
 * holds a ghost of its jar until that honey is chosen; then the real jar
 * drops in (spring, CSS only) and settles. Removing a honey lifts the jar
 * out again. Once the request is registered the box is tied with a gold
 * ribbon.
 *
 * It is the one picture in the pop-up that moves with the visitor's own
 * choices, which is the point of it: the box on screen is the box they are
 * asking for. All four jars are always in the page (hidden until chosen), so
 * nothing loads or unloads while a visitor taps.
 *
 * `compact` is the small strip version used on phones; the markup is the same.
 */
export function GiftBox({
  selected,
  label,
  sealed = false,
  compact = false,
}: {
  /** Honey slugs in the box. */
  selected: string[];
  /** What a screen reader hears — the box in words. */
  label: string;
  sealed?: boolean;
  compact?: boolean;
}) {
  return (
    <div
      className={`gs-box${compact ? " gs-box--compact" : ""}${sealed ? " is-sealed" : ""}`}
      role="img"
      aria-label={label}
    >
      <div className="gs-box__tray">
        {HONEYS.map((honey, i) => {
          const on = selected.includes(honey.slug);
          return (
            <div
              key={honey.slug}
              className={`gs-slot${on ? " is-on" : ""}`}
              style={{ "--tone": honey.tone, "--i": i } as React.CSSProperties}
            >
              <span className="gs-slot__ghost" aria-hidden />
              <Image
                className="gs-slot__jar"
                src={`/images/products/transparent/${honey.slug}-400g-bottle.webp`}
                alt=""
                width={332}
                height={376}
                sizes={compact ? "36px" : "140px"}
              />
            </div>
          );
        })}
      </div>

      <span className="gs-box__ribbon" aria-hidden>
        <span />
        <span />
      </span>
    </div>
  );
}
