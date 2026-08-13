import { HoneycombCluster } from "../illustrations";

export function GiftCTA() {
  return (
    <section id="gift" style={{ padding: "0 var(--dn-page-pad) var(--dn-space-section)" }}>
      <div
        className="relative mx-auto overflow-hidden rounded-[14px] px-8 py-16 text-center md:py-24"
        style={{ maxWidth: "var(--dn-page-max)", background: "var(--dn-tulsi)", color: "var(--dn-bg)" }}
      >
        <div
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 opacity-20 md:h-80 md:w-80"
          aria-hidden
        >
          <HoneycombCluster color="var(--dn-bg)" fillColor="var(--dn-gold)" />
        </div>

        <p
          className="text-[var(--dn-text-eyebrow)] uppercase tracking-[0.3em] opacity-75"
          style={{ fontFamily: "var(--dn-font-body)" }}
        >
          For every occasion
        </p>
        <h2
          className="relative mx-auto mt-4 max-w-2xl"
          style={{
            fontFamily: "var(--dn-font-display)",
            fontStyle: "italic",
            fontSize: "var(--dn-text-h1)",
            fontVariationSettings: '"WONK" 1, "opsz" 90, "SOFT" 0',
          }}
        >
          Gift the goodness of the forest
        </h2>
        <p
          className="relative mx-auto mt-4 max-w-md text-[var(--dn-text-body-lg)] opacity-90"
          style={{ fontFamily: "var(--dn-font-body)" }}
        >
          Pick two flavours and we will pack them into a gift box.
        </p>
        <a
          href="/new#honeys"
          className="relative mt-9 inline-flex items-center rounded-full px-7 py-3.5 text-sm font-medium"
          style={{ fontFamily: "var(--dn-font-body)", background: "var(--dn-bg)", color: "var(--dn-ink)" }}
        >
          Explore gift sets
        </a>
      </div>
    </section>
  );
}
