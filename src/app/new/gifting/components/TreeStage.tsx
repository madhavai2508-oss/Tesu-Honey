"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { HoneyTreeAnimation } from "../../components/HoneyTreeAnimation";

/**
 * dihat.in's honey tree — the approved artwork and its bees, exactly as
 * the homepage hero shows them — plus one thing the homepage does not
 * need: it stops when it is not being looked at.
 *
 * On the homepage the tree is the first screen. Here it is chapter 02 of
 * a long page read on a phone, so the bees would otherwise keep flying
 * for the whole visit. While the stage is off screen the tree's OWN
 * animations are paused.
 *
 * It used to pause GSAP's whole global timeline, on the grounds that
 * nothing else on this page used GSAP. Once the page gained its headline,
 * scroll and entrance animations that stopped being true: every one of
 * them froze, half-played and hidden, whenever the tree was off screen —
 * which is most of the time. `HoneyTreeAnimation` now hands over the GSAP
 * context that owns its tweens, and only those are paused. The tree's
 * top-level tweens are the ones to pause: a tween that sits inside a
 * timeline is carried by that timeline.
 *
 * Loaded on demand (see BrandSection): the artwork is a large inline SVG,
 * and a visitor who never reaches chapter 02 never downloads it.
 */
export default function TreeStage() {
  const stage = useRef<HTMLDivElement>(null);
  const treeContext = useRef<gsap.Context | null>(null);

  useEffect(() => {
    const el = stage.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const setRunning = (running: boolean) => {
      const animations = (treeContext.current?.data ?? []) as gsap.core.Animation[];
      for (const animation of animations) {
        if (animation?.parent !== gsap.globalTimeline) continue;
        if (running) animation.resume();
        else animation.pause();
      }
    };

    const io = new IntersectionObserver(([entry]) => setRunning(entry.isIntersecting));
    io.observe(el);

    return () => {
      io.disconnect();
      setRunning(true);
    };
  }, []);

  return (
    <div ref={stage} className="dg-tree__stage">
      <HoneyTreeAnimation className="dn-honey-tree" contextRef={treeContext} />
    </div>
  );
}
