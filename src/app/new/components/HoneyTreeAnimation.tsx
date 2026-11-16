"use client";

import { useRef, useEffect } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

import { honeyTreeMarkup } from "../illustrations/honey-tree-markup";

/**
 * ─────────────────────────────────────────────────────────────
 *  HONEY TREE — AMBIENT SCENE
 * ─────────────────────────────────────────────────────────────
 *  The approved Illustrator export, rendered verbatim and given life
 *  with GSAP. Nothing in the artwork is redrawn, recoloured or moved:
 *  the tree, hive, flowers, grass and ground are one static path and
 *  they stay exactly where the designer put them.
 *
 *  Only three systems move, and each moves in its own time:
 *
 *    BEES     seven groups, seven closed orbits, seven different
 *             periods — never cloned, never removed, never reset
 *    LEAVES   five leaves detach, fall to a landmark, fade there, and
 *             are restored to their branch while invisible
 *    DROPS    ten honey drops per ten seconds, from the one prepared
 *             cell at the bottom of the comb
 *
 *  WHY THERE IS NO VISIBLE LOOP
 *
 *  Every bee is driven by a sum of sine waves whose frequencies are
 *  whole multiples of its own period. Such a function is perfectly
 *  periodic and infinitely smooth, so position, direction and speed
 *  all match themselves when the cycle comes round — there is no seam
 *  to see, because there is no seam at all. The bees are never
 *  stopped and restarted; they simply keep going.
 *
 *  Their periods (12.7s, 15.3s, 14.6s, 11.9s, 9.4s, 13.1s, 16.4s) are
 *  deliberately unrelated. The whole arrangement only repeats after
 *  many minutes, so nothing on screen ever resets together.
 * ─────────────────────────────────────────────────────────────
 */

/**
 * One bee's orbit, described by where the bee is going.
 *
 * Position is an offset from wherever the designer placed the bee, so at
 * t = 0 every bee sits in its authored spot and the illustration loads
 * exactly as drawn.
 *
 *   half  = (1 − cos θ) / 2                    0 → 1 → 0 over the orbit
 *   dx(t) = tx·half + hx·(sin(2θ + px) − sin px)
 *   dy(t) = ty·half + bow·sin θ + hy·(sin(2θ + py) − sin py)
 *
 * with θ = 2πt. `tx, ty` is the destination — the bee arrives there at
 * the halfway point and is home again at the end, so its travel can
 * never exceed the trip it was given. `bow` pushes the outward leg away
 * from the return leg, turning a line into a loop; the small second
 * harmonics add the drift and hover that make it read as flight rather
 * than as a pendulum.
 *
 * Every term is periodic in θ and infinitely smooth, which is what makes
 * the motion seamless: the bee is never stopped, reset or restarted.
 */
type BeeTrack = {
  id: string;
  /** Seconds for one full orbit. */
  period: number;
  /** Where the orbit starts within its period (0–1); keeps bees unsynchronised. */
  phase: number;
  /** Destination offset from the authored position, reached at mid-orbit. */
  tx: number;
  ty: number;
  /** How far the outward leg bows away from the return leg. */
  bow: number;
  /** Second-harmonic drift — the hover on top of the journey. */
  hx: number;
  px: number;
  hy: number;
  py: number;
  /** Peak tilt in degrees. Kept small — bees bank, they do not spin. */
  rot: number;
  rotPhase: number;
  /**
   * The hive-entry illusion, for the two commuters only.
   *
   * `out` … `in` is the stretch of the orbit spent inside the comb.
   * The bee fades and shrinks as it reaches the hive, is invisible only
   * while overlapping it, and fades back in at a different cell. It is
   * never hidden or revealed in open air.
   */
  hive?: { fadeFrom: number; hiddenFrom: number; hiddenTo: number; fadeTo: number };
};

const BEE_TRACKS: BeeTrack[] = [
  /* Outgoing hive-side bee: leaves the hive side of the canopy, sweeps
     down and left toward the open flower side, then curves home. */
  {
    id: "BEE_01",
    period: 12.7,
    phase: 0,
    tx: -150, ty: 70, bow: 26,
    hx: 20, px: 1.1, hy: 14, py: 0.4,
    rot: 4, rotPhase: 0.6,
  },

  /* Right-side commuter: out to the lower right flowers, then a long
     curve back up past the OUTSIDE of the hive. It never goes in. */
  {
    id: "BEE_02",
    period: 15.3,
    phase: 0.31,
    tx: 140, ty: 55, bow: -34,
    hx: 22, px: 2.2, hy: 16, py: 1.5,
    rot: 5, rotPhase: 0.2,
  },

  /* Incoming pollen bee, the long commute. Its destination (+423, −62)
     lands it at roughly (1010, 645) — inside the comb — at mid-orbit,
     which is where the hive window below is centred. */
  {
    id: "BEE_03",
    period: 14.6,
    phase: 0.55,
    tx: 423, ty: -62, bow: 45,
    hx: 18, px: 0.7, hy: 12, py: 2.6,
    rot: 4, rotPhase: 0.1,
    hive: { fadeFrom: 0.41, hiddenFrom: 0.455, hiddenTo: 0.545, fadeTo: 0.59 },
  },

  /* The second incoming bee, arriving from the right instead. Same comb,
     a different approach, and it leaves by a different cell. */
  {
    id: "BEE_04",
    period: 11.9,
    phase: 0.12,
    tx: -157, ty: -55, bow: -38,
    hx: 16, px: 2.9, hy: 12, py: 0.9,
    rot: 5, rotPhase: 0.75,
    hive: { fadeFrom: 0.41, hiddenFrom: 0.455, hiddenTo: 0.545, fadeTo: 0.59 },
  },

  /* Pollen bee working the flowers on the far left. Small loops only —
     it stays on its patch. */
  {
    id: "BEE_05",
    period: 9.4,
    phase: 0.68,
    tx: 30, ty: 22, bow: 18,
    hx: 11, px: 1.9, hy: 8, py: 0.3,
    rot: 6, rotPhase: 0.45,
  },

  /* Local bee that drifts hive-ward and back without ever arriving. At
     its furthest it is just short of the comb, still in open air. */
  {
    id: "BEE_06",
    period: 13.1,
    phase: 0.43,
    tx: 30, ty: -52, bow: 22,
    hx: 13, px: 0.5, hy: 9, py: 2.1,
    rot: 5, rotPhase: 0.9,
  },

  /* Mixed bee: pollen work low and right, then a medium climb to hover
     off the outside of the hive before drifting back down. */
  {
    id: "BEE_07",
    period: 16.4,
    phase: 0.87,
    tx: 10, ty: -120, bow: 30,
    hx: 14, px: 2.4, hy: 10, py: 1.2,
    rot: 4, rotPhase: 0.3,
  },
];

/**
 * Five falling leaves.
 *
 * Each one falls until it reaches a real landmark in the drawing and only
 * lets go there. The landmarks were measured out of the artwork rather than
 * eyeballed — flower heads sit between y 800 and y 830, the trunk runs from
 * x 669 to x 773, and the canvas ends at y 1024.
 *
 *   LEAF_01  starts (255, 249), drifts to x≈300 — the small flower at
 *            x 245–300, head from y 823. Lands at y 830.
 *   LEAF_02  starts (680, 52), drifts to x≈642 — the flower immediately
 *            left of the trunk. Lands at y 832.
 *   LEAF_03  starts (1387, 412), drifts to x≈1439 — nothing to meet on the
 *            way down, so it falls to the bottom edge, y 1024, and is gone
 *            exactly as it arrives there.
 *
 * TWO OF THESE ARE COPIES, AND THAT IS DELIBERATE
 *
 * The artwork ships three loose leaves, and there is nothing else in it that
 * could plausibly come away from a branch. To get shedding between the left
 * and the middle of the canopy, and again between the middle and the right,
 * two copies of LEAF_02's artwork are added and parked on branches there.
 *
 * This was asked for explicitly. It is worth flagging that the original
 * brief forbade extra leaves; the copies exist because that rule was lifted,
 * not because it was overlooked. The bees are still never cloned.
 *
 *   LEAF_04  parked at (470, 330), drifts to x≈525 — the flower cluster at
 *            x 463–606.
 *   LEAF_05  parked at (1100, 300), drifts to x≈1140 — the flower cluster at
 *            x 1111–1160.
 *
 * Every fall runs at a constant ≈55px per second, the speed the first short
 * falls had, so the leaves still drift rather than drop.
 *
 * WHY EACH LEAF HAS ITS OWN CYCLE
 *
 * A single shared cycle would have to be as long as the slowest leaf's whole
 * sequence — about 23s — and five leaves spread across that would detach in
 * a visible rhythm. Giving each its own period (15s to 25s, none a multiple
 * of another) means a leaf comes away every three seconds or so, at spacings
 * that never repeat.
 */
type LeafCycle = {
  id: string;
  /** Seconds from one detachment to the next, for this leaf alone. */
  cycle: number;
  start: number;
  fall: number;
  drift: number;
  rotate: number;
  drop: number;
  /** Set on the copies: which leaf to clone, and where to park it. */
  copyOf?: string;
  parkAt?: [number, number];
};

const LEAF_CYCLES: LeafCycle[] = [
  { id: "LEAF_01", cycle: 15, start: 0.8, fall: 10.5, drift: 46, rotate: 27, drop: 581 },
  {
    id: "LEAF_04",
    cycle: 16,
    start: 3.2,
    fall: 9.0,
    drift: 55,
    rotate: -24,
    drop: 500,
    copyOf: "LEAF_02",
    parkAt: [-210, 279],
  },
  { id: "LEAF_02", cycle: 22, start: 5.9, fall: 14.0, drift: -38, rotate: -26, drop: 780 },
  {
    id: "LEAF_05",
    cycle: 21,
    start: 8.4,
    fall: 9.5,
    drift: 40,
    rotate: 29,
    drop: 530,
    copyOf: "LEAF_02",
    parkAt: [420, 249],
  },
  { id: "LEAF_03", cycle: 25, start: 11.3, fall: 11.0, drift: 52, rotate: 31, drop: 612 },
];

/**
 * Ten drops in ten seconds, spaced unevenly on purpose — a drop a
 * second would read as a metronome, which is the one thing honey is not.
 */
const DROP_TIMES = [0.45, 1.38, 2.46, 3.17, 4.31, 5.12, 6.23, 7.08, 8.26, 9.32];

const CYCLE = 10;
const TAU = Math.PI * 2;

/** Smooth 0→1 ramp with zero slope at both ends — no visible kick. */
function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function HoneyTreeAnimation({
  className,
  contextRef,
}: {
  className?: string;
  /** Receives the GSAP context that owns every animation of this tree, so a
      parent (`TreeStage`) can pause just the tree and nothing else on the page. */
  contextRef?: React.MutableRefObject<gsap.Context | null>;
}) {
  const root = useRef<HTMLDivElement>(null);

  const { context } = useGSAP(
    () => {
      const el = root.current;
      if (!el) return;

      /* Accessibility: with reduced motion requested, the illustration
         still renders — it simply never moves. Nothing is hidden and no
         tween is created. */
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const svg = el.querySelector("svg");
      if (!svg) return;

      /* Every lookup is scoped to this component's own container, so a
         second copy of the illustration elsewhere on the page could never
         be caught by these selectors. */
      const pick = <T extends SVGElement>(id: string) => el.querySelector<T>(`#${id}`);

      /* ── BEES ──────────────────────────────────────────────────
         One tween per bee, driving a plain number from 0 to 1 with no
         easing and no end. Everything visible is computed from that
         number, so the motion is continuous by construction. */
      BEE_TRACKS.forEach((track) => {
        const bee = pick<SVGGElement>(track.id);
        if (!bee) return;

        const setX = gsap.quickSetter(bee, "x", "px") as (v: number) => void;
        const setY = gsap.quickSetter(bee, "y", "px") as (v: number) => void;
        const setRot = gsap.quickSetter(bee, "rotation", "deg") as (v: number) => void;
        const setOpacity = gsap.quickSetter(bee, "opacity") as (v: number) => void;
        const setScale = gsap.quickSetter(bee, "scale") as (v: number) => void;

        // Rotate and scale about the bee itself, never about the canvas.
        gsap.set(bee, { transformOrigin: "50% 50%" });

        const state = { t: track.phase };

        gsap.to(state, {
          t: track.phase + 1,
          duration: track.period,
          ease: "none",
          repeat: -1,
          onUpdate: () => {
            const t = state.t % 1;
            const th = TAU * t;

            // 0 at the start of the orbit, 1 at the destination, 0 again on return.
            const half = (1 - Math.cos(th)) / 2;

            setX(track.tx * half + track.hx * (Math.sin(2 * th + track.px) - Math.sin(track.px)));
            setY(
              track.ty * half +
                track.bow * Math.sin(th) +
                track.hy * (Math.sin(2 * th + track.py) - Math.sin(track.py)),
            );
            setRot(track.rot * Math.sin(th + track.rotPhase * TAU));

            if (!track.hive) return;

            /* Hive entry: fade and shrink into the comb, hold at zero
               while overlapping it, then swell back out of it. The bee
               keeps flying along the same orbit the whole time, so it
               emerges from a different cell without being repositioned
               by hand — and it is the same SVG node throughout. */
            const { fadeFrom, hiddenFrom, hiddenTo, fadeTo } = track.hive;
            const arriving = smoothstep(fadeFrom, hiddenFrom, t);
            const leaving = smoothstep(hiddenTo, fadeTo, t);
            const hidden = t < hiddenFrom ? arriving : t < hiddenTo ? 1 : 1 - leaving;

            setOpacity(1 - hidden);
            setScale(1 - hidden * 0.2);
          },
        });
      });

      /* ── LEAVES ────────────────────────────────────────────────
         A timeline each, on its own cycle, staggered by `start`. The
         reset to the branch always happens at opacity 0. */
      const addedLeaves: SVGGElement[] = [];

      LEAF_CYCLES.forEach((leaf) => {
        let node = pick<SVGGElement>(leaf.id);

        /* The two copies do not exist in the export, so they are built
           here: LEAF_02's artwork, parked on another branch by a wrapper
           that carries the offset. The wrapper holds the position and the
           copy inside it is what animates, exactly like a real leaf — so
           the fall code below does not need to know the difference. */
        if (!node && leaf.copyOf && leaf.parkAt) {
          const original = pick<SVGGElement>(leaf.copyOf);
          if (!original) return;

          const perch = document.createElementNS("http://www.w3.org/2000/svg", "g");
          perch.setAttribute("transform", `translate(${leaf.parkAt[0]} ${leaf.parkAt[1]})`);
          perch.setAttribute("data-extra-leaf", leaf.id);

          const copy = original.cloneNode(true) as SVGGElement;
          copy.removeAttribute("id");
          perch.appendChild(copy);
          svg.appendChild(perch);
          addedLeaves.push(perch);

          node = copy;
        }

        if (!node) return;

        gsap.set(node, { transformOrigin: "50% 50%" });

        const tl = gsap.timeline({ repeat: -1, defaults: { ease: "none" } });

        // Hanging on the branch, perfectly still.
        tl.set(node, { x: 0, y: 0, rotation: 0, opacity: 1 }, 0);

        // Detach and fall. `power1.in` alone reads as a stone dropping,
        // so the drift and the turn run on their own gentler curves.
        tl.to(node, { y: leaf.drop, duration: leaf.fall, ease: "power1.in" }, leaf.start);
        tl.to(node, { x: leaf.drift, duration: leaf.fall, ease: "sine.inOut" }, leaf.start);
        tl.to(node, { rotation: leaf.rotate, duration: leaf.fall, ease: "sine.inOut" }, leaf.start);

        /* The leaf stays solid for nine tenths of the way down and only
           lets go over the final tenth — so it reads as a leaf falling
           out of view, not as one dissolving in mid-air. On a 5.4s fall
           that is a little over half a second. */
        tl.to(node, { opacity: 0, duration: leaf.fall * 0.1 }, leaf.start + leaf.fall * 0.9);

        /* Back on the branch, unseen. The 0.08s of slack keeps the reset
           strictly after the fade has finished, so the jump can never
           land on a frame where the leaf is still faintly visible. */
        tl.set(node, { x: 0, y: 0, rotation: 0 }, leaf.start + leaf.fall + 0.08);
        tl.to(node, { opacity: 1, duration: 0.9 }, leaf.start + leaf.fall + 0.35);

        /* Hold this leaf's own cycle. Without it the timeline would end
           with its content and the leaf would come away again immediately. */
        tl.set({}, {}, leaf.cycle);
      });

      /* ── HONEY DROPS ──────────────────────────────────────────
         The master stays hidden and untouched; it is the template. Ten
         copies are made because ten drops must be able to overlap — and
         the brief allows cloning the drop, unlike bees and leaves.
         The copies carry no id, so the document keeps exactly one
         HONEY_DROP_MASTER. */
      const master = pick<SVGGElement>("HONEY_DROP_MASTER");
      let stage: SVGGElement | null = null;

      if (master) {
        stage = document.createElementNS("http://www.w3.org/2000/svg", "g");
        stage.setAttribute("data-honey-drops", "");
        svg.appendChild(stage);

        DROP_TIMES.forEach((time, i) => {
          const drop = master.cloneNode(true) as SVGGElement;
          drop.removeAttribute("id");
          drop.setAttribute("data-drop", String(i));
          stage!.appendChild(drop);

          gsap.set(drop, { transformOrigin: "50% 0%", opacity: 0 });

          /* Each drop owns its cycle: 10s from one appearance to the
             next, with `repeatDelay` covering the wait. Nothing shares a
             master timeline, so a drop still falling at the ten-second
             mark is never cut short. */
          const fall = 2.35;
          const tl = gsap.timeline({
            repeat: -1,
            repeatDelay: CYCLE - fall,
            delay: time,
          });

          tl.set(drop, { y: 0, scaleY: 1, opacity: 0 })
            // Swelling at the lip of the cell.
            .to(drop, { opacity: 1, duration: 0.3, ease: "sine.out" })
            // Falling, stretching barely enough to notice.
            .to(drop, { y: 104, duration: fall - 0.3, ease: "power1.in" }, 0)
            .to(drop, { scaleY: 1.12, duration: fall - 0.3, ease: "power1.in" }, 0)
            .to(drop, { opacity: 0, duration: 0.85, ease: "sine.in" }, fall - 0.85);
        });
      }

      /* GSAP reverts its own tweens, but the drop copies are DOM we made,
         so we take them away ourselves. Without this a fast refresh in
         development would leave a second set of drops behind. */
      return () => {
        stage?.remove();
        addedLeaves.forEach((perch) => perch.remove());
      };
    },
    { scope: root },
  );

  // Handed over in an effect: refs are not written during render
  useEffect(() => {
    if (contextRef) contextRef.current = context;
  }, [context, contextRef]);

  return (
    <div
      ref={root}
      className={className}
      /* Decorative. The page says everything this picture says, so a
         screen reader is spared a description of a tree it cannot use. */
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: honeyTreeMarkup }}
    />
  );
}
