import Link from "next/link";

import { guides } from "../guide/guides";
import { Inline } from "../guide/inline";

/**
 * The whole honey guide, on a honey's own page: every article, one tap to open, so a person
 * choosing a honey can read how to tell pure honey, why it crystallises, how to use it, without leaving the
 * page where they can buy it. The words are the guide's own (`guide/guides.ts`); nothing is rewritten here.
 * Each article also keeps its own page, linked from its footer.
 */
export function GuideAccordion() {
  return (
    <div className="hp-gd">
      {guides.map((g) => (
        <details key={g.slug} className="hp-gd__item">
          <summary>
            <span className="hp-gd__title">{g.title}</span>
            <span className="hp-gd__meta">{g.minutes} min read</span>
          </summary>

          <div className="hp-gd__body">
            <p className="hp-gd__lead">
              <Inline text={g.lead} />
            </p>
            {g.blocks.map((b) => (
              <section key={b.h}>
                <h3>{b.h}</h3>
                {b.p?.map((t) => (
                  <p key={t.slice(0, 30)}>
                    <Inline text={t} />
                  </p>
                ))}
                {b.ul && (
                  <ul>
                    {b.ul.map((t) => (
                      <li key={t.slice(0, 30)}>
                        <Inline text={t} />
                      </li>
                    ))}
                  </ul>
                )}
                {b.ol && (
                  <ol>
                    {b.ol.map((t) => (
                      <li key={t.slice(0, 30)}>
                        <Inline text={t} />
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            ))}
            <p className="hp-gd__more">
              <Link href={`/guide/${g.slug}`}>Open this article on its own page →</Link>
            </p>
          </div>
        </details>
      ))}
    </div>
  );
}
