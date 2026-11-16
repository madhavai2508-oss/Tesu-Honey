import { problem } from "../gifting-content";
import { HeadlineText, SectionHead } from "./ui";

/**
 * ─────────────────────────────────────────────────────────────
 *  CHAPTER 01 — THE PROBLEM, THEN THE REFRAME
 * ─────────────────────────────────────────────────────────────
 *  Belief beats 2, 3 and 5: recognition, new belief, and the category
 *  thought the whole page turns on.
 *
 *  THE MEMORY LINE is four words — Received → Opened → Consumed →
 *  Forgotten — with the last one in the olive accent. It was once drawn
 *  as a carton fading four times; the owner asked for the words alone.
 *
 *  The enemy is forgettable gifting — never mithai, dry fruits or any
 *  other category.
 * ─────────────────────────────────────────────────────────────
 */
export function ProblemSection() {
  return (
    <section className="dg-section dg-problem" aria-labelledby="dg-problem">
      <div className="dg-wrap">
        <SectionHead id="dg-problem" chapter={problem.chapter} eyebrow={problem.eyebrow} headline={problem.headline} />

        <ol className="dg-memory" aria-label="What happens to most corporate gifts">
          {problem.memoryLine.map((state, i) => (
            <li key={state}>
              {i > 0 ? (
                <span className="dg-memory__arrow" aria-hidden="true">
                  →
                </span>
              ) : null}
              <span className="dg-memory__label">{state}</span>
            </li>
          ))}
        </ol>

        {/* Paired rows, never a table — the blueprint's mobile rule. */}
        <ul className="dg-pairs" aria-label="From an item to an experience">
          {problem.comparison.map((row, i) => (
            <li key={row.from} data-reveal="" style={{ "--i": i } as React.CSSProperties}>
              <span className="dg-pairs__from">{row.from}</span>
              <span className="dg-pairs__arrow" aria-hidden="true">
                →
              </span>
              <span className="dg-pairs__to">{row.to}</span>
            </li>
          ))}
        </ul>

        <p className="dg-signature" data-reveal="">
          <HeadlineText headline={problem.signature} />
        </p>
      </div>
    </section>
  );
}
