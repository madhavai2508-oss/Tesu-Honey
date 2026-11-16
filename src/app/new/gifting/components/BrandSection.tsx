"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { brandMeaning } from "../gifting-content";
import { HeadlineText, SectionHead } from "./ui";

/**
 * ─────────────────────────────────────────────────────────────
 *  CHAPTER 02 — WHY DIHAT (belief beat 4: brand meaning)
 * ─────────────────────────────────────────────────────────────
 *  The paragraphs are gone; dihat.in's own honey tree tells it — a hive on
 *  a flowering tree, bees working the wildflowers below. The source, drawn
 *  in the brand's rural line-art language, as the blueprint asks, and
 *  never "poor village" photography.
 *
 *  The artwork is heavy, so it is fetched only when this chapter comes
 *  within a screen of the viewport. Until then the stage holds its exact
 *  box, so nothing shifts when the tree arrives.
 * ─────────────────────────────────────────────────────────────
 */

const TreeStage = dynamic(() => import("./TreeStage"), { ssr: false });

export function BrandSection() {
  const frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = frame.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        io.disconnect();
      },
      { rootMargin: "100% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section id="why-dihat" className="dg-section dg-brand" aria-labelledby="dg-brand">
      <div className="dg-wrap dg-brand__grid">
        <SectionHead
          id="dg-brand"
          className="dg-brand__head"
          chapter={brandMeaning.chapter}
          eyebrow={brandMeaning.eyebrow}
          headline={brandMeaning.headline}
        />

        <div
          ref={frame}
          className="dg-tree"
          role="img"
          aria-label="Dihat’s honey tree: a hive hanging from a flowering tree, with bees among the wildflowers below"
        >
          {near ? <TreeStage /> : null}
        </div>

        <p className="dg-brand__statement" data-reveal="">
          <HeadlineText headline={brandMeaning.statement} />
        </p>
      </div>
    </section>
  );
}
