import { Check } from "lucide-react";

import { formChrome } from "../../form-content";

/**
 * Where the visitor is in the four questions.
 *
 * Done steps are buttons back to their step (replacing the old recap lines:
 * a wrong answer is one tap away). The step you are on is highlighted, and
 * the line behind the dots fills as you go. On a phone the labels fold away
 * and only the dots and the words "Step n of 4" remain.
 */
export function StepTrail({
  step,
  onGo,
}: {
  step: number;
  onGo: (step: 0 | 1 | 2 | 3) => void;
}) {
  const labels = formChrome.trail;

  return (
    <ol
      className="gs-trail"
      aria-label={formChrome.progress(step + 1, labels.length)}
      style={{ "--fill": step / (labels.length - 1) } as React.CSSProperties}
    >
      {labels.map((name, i) => {
        const done = i < step;
        const current = i === step;
        const body = (
          <>
            <span className="gs-trail__dot" aria-hidden>
              {done ? <Check size={12} strokeWidth={3} /> : i + 1}
            </span>
            <span className="gs-trail__name">{name}</span>
          </>
        );
        return (
          <li key={name} className={done ? "is-done" : current ? "is-current" : ""} aria-current={current ? "step" : undefined}>
            {done ? (
              <button type="button" className="gs-trail__btn" onClick={() => onGo(i as 0 | 1 | 2 | 3)}>
                {body}
                <span className="sr-only"> — change</span>
              </button>
            ) : (
              <span className="gs-trail__btn">{body}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
