/**
 * Editorial asymmetric section — bada Fraunces statement, patli
 * paragraph column jiske pehle akshar pe drop-cap, aur neeche ek chhoti
 * chaptered strip (village → beekeeper → forest → hive → bottle).
 *
 * Drop cap aur chaptered-narrative dono "Editorial Grid / Magazine" aur
 * "Scroll-Triggered Storytelling" — design-intelligence skill ke apne
 * pattern database se — is section ke liye seedhe match the.
 */
const CHAPTERS = ["Village", "Beekeeper", "Forest", "Hive", "Bottle"];

export function StoryStrip() {
  return (
    <section id="story" style={{ padding: "var(--dn-space-section) var(--dn-page-pad)" }}>
      <div className="mx-auto grid grid-cols-1 gap-12 md:grid-cols-[1.1fr_0.9fr] md:gap-20" style={{ maxWidth: "var(--dn-page-max)" }}>
        <p
          style={{
            fontFamily: "var(--dn-font-display)",
            fontStyle: "italic",
            fontSize: "var(--dn-text-statement)",
            lineHeight: 1.25,
            fontVariationSettings: '"WONK" 0, "opsz" 60, "SOFT" 30',
          }}
        >
          Raw honey crystallises, settles, and tastes a little different
          from one harvest to the next. We could process all of that
          away — but then it would not be honey anymore.
        </p>

        <div>
          <p
            className="max-w-md text-[var(--dn-text-body-lg)] leading-relaxed opacity-90"
            style={{ fontFamily: "var(--dn-font-body)" }}
          >
            <span
              aria-hidden
              className="float-left mr-2 mt-1 leading-[0.8]"
              style={{ fontFamily: "var(--dn-font-display)", fontSize: "3.6em" }}
            >
              H
            </span>
            arvested under the guidance of a Padma Shri awardee and packed
            in Indore, Madhya Pradesh. That is the whole supply chain — a
            forest, a beekeeper, and a jar.
          </p>

          {/* Chaptered strip */}
          <div className="mt-12 flex items-center" style={{ fontFamily: "var(--dn-font-body)" }}>
            {CHAPTERS.map((c, i) => (
              <div key={c} className="flex flex-1 items-center last:flex-none">
                <div className="flex flex-col items-center gap-2 text-center">
                  <span
                    className="size-2 rounded-full"
                    style={{ background: i === CHAPTERS.length - 1 ? "var(--dn-gold)" : "var(--dn-ink)" }}
                  />
                  <span className="text-xs uppercase tracking-wider opacity-70">{c}</span>
                </div>
                {i < CHAPTERS.length - 1 && (
                  <span className="mx-2 h-px flex-1" style={{ background: "var(--dn-ink-faint)" }} />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
