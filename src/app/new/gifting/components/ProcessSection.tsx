import Image from "next/image";
import { processSteps } from "../gifting-content";
import { PlanButton } from "./PlanButton";
import { SectionHead } from "./ui";

/**
 * ─────────────────────────────────────────────────────────────
 *  CHAPTER 07 — ONE CONVERSATION, THREE STEPS (belief beat 7: action)
 * ─────────────────────────────────────────────────────────────
 *  What happens after the tap, in one glance. The picture is the real
 *  first step of the requirement form the button opens — no icons.
 *
 *  The CTA opens the existing three-step form; routing is unchanged.
 * ─────────────────────────────────────────────────────────────
 */
export function ProcessSection() {
  return (
    <section className="dg-section dg-process" aria-labelledby="dg-process">
      <div className="dg-wrap dg-process__grid">
        <SectionHead
          id="dg-process"
          className="dg-process__head"
          chapter={processSteps.chapter}
          eyebrow={processSteps.eyebrow}
          headline={processSteps.headline}
        />

        <figure className="dg-process__shot" data-reveal="">
          <Image
            src={processSteps.screenshot.src}
            alt={processSteps.screenshot.alt}
            width={780}
            height={1688}
            sizes="(min-width: 900px) 240px, 36vw"
          />
        </figure>

        <ol className="dg-process__steps">
          {processSteps.steps.map((step, i) => (
            <li key={step} data-reveal="" style={{ "--i": i } as React.CSSProperties}>
              <span className="dg-process__n" aria-hidden="true">
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <div className="dg-process__actions">
          <PlanButton label={processSteps.cta} source="process" />
          <p className="dg-micro">{processSteps.assurance.join(" · ")}</p>
        </div>
      </div>
    </section>
  );
}
