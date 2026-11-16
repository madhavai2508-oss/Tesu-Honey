"use client";

import { useRef } from "react";
import Image from "next/image";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { hasMouse, prefersReducedMotion } from "../../lib/motion";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

/**
 * The hero picture: four honey jars as a transparent cutout, standing on
 * the page with a warm glow behind them and a shadow on the "floor".
 *
 * Two motions, both short:
 *   - The jars wipe in from left to right while rising a little, so they
 *     appear one after another. Once, then still. In the hero this plays on
 *     load; on the closing band (`eager={false}`) when it is scrolled to.
 *   - With a mouse, the jars and the glow drift a few pixels against each
 *     other as the pointer moves. It answers the pointer; it never plays
 *     on its own.
 *
 * With reduced motion neither runs and the image is simply there.
 * The glow and shadow are CSS (`.dg-hero__media`), so they exist even
 * without JavaScript.
 */
export function HeroStage({
  src,
  alt,
  dark = false,
  eager = true,
  sizes = "(min-width: 900px) 56vw, 100vw",
}: {
  src: string | null;
  alt: string;
  /** On the olive band: a stronger glow and a deeper shadow. */
  dark?: boolean;
  /** The hero picture is the first thing seen (priority load, animates on
      arrival). Below the fold it loads lazily and animates when reached. */
  eager?: boolean;
  sizes?: string;
}) {
  const stage = useRef<HTMLElement>(null);
  const jars = useRef<HTMLImageElement>(null);

  useGSAP(
    () => {
      const el = stage.current;
      const img = jars.current;
      if (!el || !img || prefersReducedMotion()) return;

      gsap.fromTo(
        img,
        { clipPath: "inset(0 100% 0 0)", y: 26 },
        {
          clipPath: "inset(0 0% 0 0)",
          y: 0,
          duration: 1.15,
          ease: "power3.inOut",
          clearProps: "clipPath",
          ...(eager ? {} : { scrollTrigger: { trigger: el, start: "top 82%" } }),
        },
      );

      if (!hasMouse()) return;

      const moveJars = gsap.quickTo(img, "x", { duration: 0.8, ease: "power3.out" });
      const liftJars = gsap.quickTo(img, "y", { duration: 0.8, ease: "power3.out" });
      const moveGlow = gsap.quickTo(el, "--glow-x", { duration: 1, ease: "power3.out" });

      const onMove = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5; // -0.5 … 0.5
        const py = (e.clientY - r.top) / r.height - 0.5;
        moveJars(px * 14);
        liftJars(py * 8);
        moveGlow(-px * 28);
      };
      const onLeave = () => {
        moveJars(0);
        liftJars(0);
        moveGlow(0);
      };

      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerleave", onLeave);
      return () => {
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerleave", onLeave);
      };
    },
    { scope: stage },
  );

  if (!src) return null;

  return (
    <figure ref={stage} className={`dg-hero__media${dark ? " dg-hero__media--dark" : ""}`}>
      <Image
        ref={jars}
        className="dg-hero__image"
        src={src}
        alt={alt}
        width={1254}
        height={462}
        sizes={sizes}
        priority={eager}
      />
    </figure>
  );
}
