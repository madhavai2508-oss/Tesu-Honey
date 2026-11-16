"use client";

import { useEffect, useRef, useState } from "react";

import { Media } from "@/components/media";
import { cn } from "@/lib/utils";

/**
 * Product ki photo — box se bottle mein badalti hui.
 *
 *  Jahan mouse hai (chhota laptop bhi)
 *      Box dikhta hai. Hover karte hi bottle aa jaata hai. Hover hatte hi
 *      wapas box. Bina hover kiye bottle KABHI nahi dikhti.
 *
 *  Touch, aur screen KHADI (portrait) ho
 *      Scroll ke saath badalta hai. Card jab screen ke neeche hota hai to
 *      poora box, screen ke beech mein aate hi upar aadhi bottle + neeche
 *      aadha box, aur upar pahunchte-pahunchte poori bottle.
 *
 *  Touch, par screen CHAUDI (landscape) ho
 *      Kuch nahi hota — sirf box. Chaudi screen pe apne aap chalta reveal
 *      bina maange wale slider jaisa lagta hai, isliye wahan band hai.
 *      Phone ghumate hi ye dono ke beech live badal jaata hai.
 *
 *  Jinhone "reduce motion" on kiya hua hai
 *      Mouse ho to hover pe bottle, par bina fade ke — turant.
 *      Touch pe koi animation nahi, bas box.
 *
 *  Agar box ki photo abhi maujood nahi hai
 *      Sirf bottle dikhta hai. Box ki photo aate hi effect apne aap chalu
 *      ho jaayega, code badalne ki zarurat nahi.
 */

type Mode = "pending" | "hover" | "scroll" | "static";

export function ProductMedia({
  box,
  bottle,
  alt,
  sizes,
  priority,
  className,
  crossfade = false,
}: {
  box: string;
  bottle: string;
  alt: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
  /**
   * Bottle dikhte waqt box ko bhi GAYAB kar do.
   *
   * Default `false` — purani live site ke liye, jahan dono photos ka
   * background safed hai aur bottle box ko waise hi poora dhak deti
   * hai. Wahan box hataane ki zaroorat nahi.
   *
   * Nayi site (port 4000) TRANSPARENT photos use karti hai; wahan box
   * bottle ke kinaron se jhaankta reh jaata tha, isliye wahan `true`.
   */
  crossfade?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("pending");
  const [progress, setProgress] = useState(0);
  const [boxMissing, setBoxMissing] = useState(false);
  /** User ne abhi tak scroll kiya hai ya nahi — isse pehle poora box dikhta hai */
  const [started, setStarted] = useState(false);
  /** Pehli scroll pe jhatka na lage, uske liye chhoti si transition */
  const [smoothing, setSmoothing] = useState(false);
  /** "reduce motion" wale users — inke liye fade hata dete hain */
  const [reduced, setReduced] = useState(false);
  /**
   * Mouse card ke upar hai ya nahi.
   *
   * Ye JS se rakhte hain, Tailwind ke `group-hover:` se nahi. Wajah: Tailwind
   * v4 har hover utility ko `@media (hover: hover)` mein lapet deta hai, aur
   * wo query sirf MUKHYA input dekhti hai. Touchscreen wale Windows laptop pe
   * mukhya input touch mana jaata hai — mouse laga hone ke bawajood — to wo
   * poora block hi lagoo nahi hota aur hover chup-chaap mar jaata hai.
   */
  const [hovered, setHovered] = useState(false);

  // Kaunsa behaviour chalega — ye sirf ek baar, mount ke baad tay hota hai.
  // matchMedia server pe hota hi nahi, isliye ye mount ke baad hi ho sakta hai.
  useEffect(() => {
    /* `any-hover` / `any-pointer` — `hover` / `pointer` NAHI.
       Bina "any" wale sawaal sirf MUKHYA input ke baare mein hote hain. Jis
       Windows laptop mein touchscreen hai, wahan Chrome mukhya input touch
       bataata hai — mouse laga hone ke bawajood. Us se `pointer: fine` false
       aa jaata tha, mode "static" ban jaata tha, aur hover pe kuch nahi hota
       tha. `any-*` poochta hai "kya kisi bhi input mein ye khoobi hai" —
       mouse hai to haan, chahe touchscreen bhi ho.

       (Pehle yahan `min-width: 1024px` bhi tha — wo bhi galat tha, chhote
       laptop pe mouse hone par bhi scroll wala behaviour chal jaata tha.) */
    const hasMouse = window.matchMedia(
      "(any-hover: hover) and (any-pointer: fine)",
    ).matches;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only API; mount pe ek hi baar
    setReduced(reduceMotion);

    if (hasMouse) {
      setMode("hover");
      return;
    }

    /* Scroll wala reveal sirf KHADI (portrait) screen pe chalta hai.
       Chaudi (landscape) screen pe wo bina maange chalne wale slider jaisa
       lagta hai — user ne kuch kiya hi nahi, aur photo apne aap badal rahi
       hoti hai. Wahan seedha box, aur bas.

       Chaudai nahi, screen ka ANUPAAT dekhte hain — aur live dekhte hain:
       phone khada hai to reveal chalega, wahi phone ghumate hi band ho
       jaayega, page refresh kiye bina. */
    const portrait = window.matchMedia("(orientation: portrait)");

    const apply = () =>
      setMode(reduceMotion || !portrait.matches ? "static" : "scroll");

    apply();
    portrait.addEventListener("change", apply);
    return () => portrait.removeEventListener("change", apply);
  }, []);

  // Mobile/tab: scroll ke hisaab se progress
  useEffect(() => {
    if (mode !== "scroll") return;

    const el = ref.current;
    if (!el) return;

    let frame = 0;

    const measure = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const centerY = rect.top + rect.height / 2;

      /*
         Poora badlav ek patti ke andar hota hai — 42% se 12% ke
         beech. Us patti ke bahar kuch nahi badalta:

           card ka center 100%–42% pe  → 0    (poora box)
           42%                         → 0    yahin se shuru
           27%                         → 0.5  (aadhi bottle)
           12%                         → 1    yahin poori khul jaati hai
           12%–0% pe                   → 1    (poori bottle, tiki hui)

         Patti UPAR khiskayi gayi hai (pehle 75%→25% thi). Wajah: nav
         se "our honeys" dabane pe section screen ke bilkul upar aa
         jaata hai aur PEHLA card ~28% pe khada hota hai. Purani patti
         mein wo jagah "94% khula" thi — yaani landing hote hi pehla
         card jar dikhata tha aur baaki sab dabbe. Ek hi kataar mein do
         alag cheezein, jo toota hua lagta tha.

         Aakhri lakeer sabse zaroori hai: reveal card ke screen se
         BAHAR jaane se pehle hi khatam ho jaata hai, aur uske baad
         poori bottle upar ke chauthai hisse tak dikhti rehti hai.

         Pehle ye 50%→0% pe khatam hota tha, yaani poori bottle theek
         us pal banti thi jab card upar se nikal raha hota tha — aankh
         ko wo dikhti hi nahi thi.
      */
      const START = vh * 0.42; // yahan se badalna shuru
      const SPAN = vh * 0.3; // itni doori mein poora ho jaata hai
      const raw = (START - centerY) / SPAN;
      setProgress(Math.min(1, Math.max(0, raw)));
    };

    const onScroll = () => {
      // Pehli scroll pe hi effect shuru hota hai.
      // Mount pe measure() JAAN-BUJH KE nahi chalate: shop page khulte hi
      // pehla card viewport ke ~70% pe hota hai, to progress turant ~0.3
      // aa jaata aur aadha-adhoora bottle pehle se hi dikhta — wahi glitch
      // lagta tha. Ab page khulne pe hamesha poora box dikhta hai.
      if (!started) {
        setStarted(true);
        // Pehli baar catch-up karte waqt jhatka na lage, iske liye thodi der
        // ke liye clip-path pe transition lagti hai. Uske baad hat jaati hai,
        // taaki aage ka scroll bilkul 1:1 rahe.
        setSmoothing(true);
        window.setTimeout(() => setSmoothing(false), 400);
      }
      if (!frame) frame = requestAnimationFrame(measure);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [mode, started]);

  // Box ki photo hai hi nahi — sirf bottle dikhao
  if (boxMissing) {
    return (
      <div className={cn("relative h-full w-full", className)}>
        <Media
          src={bottle}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          className="object-contain"
        />
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={cn("relative h-full w-full", className)}
      /* pointerType dekhte hain: touch pe browser tap ke baad nakli
         mouseenter bhejta hai, aur us se bottle chipak ke reh jaati. */
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setHovered(false);
      }}
    >
      {/* Neeche ki parat: box */}
      <div
        className={cn(
          "absolute inset-0",
          /* crossfade ke bina box hamesha poora dikhta rehta hai —
             purani site ke liye theek, kyunki wahan dono photos ka
             background SAFED hai aur bottle box ko poora dhak deti hai.

             Nayi site pe photos TRANSPARENT hain, to box bottle ke
             charo taraf se jhaankne lagta tha. Isliye crossfade mein
             box bhi gayab hota hai — hover pe fade, aur scroll mein
             ulti clip (jitna bottle khulti hai, utna box kat-ta hai). */
          crossfade &&
            mode !== "scroll" &&
            (hovered ? "opacity-0" : "opacity-100"),
          crossfade &&
            mode !== "scroll" &&
            !reduced &&
            "transition-opacity duration-500 ease-out",
        )}
        style={
          crossfade && mode === "scroll"
            ? { clipPath: `inset(${progress * 100}% 0 0 0)` }
            : undefined
        }
      >
        <Media
          src={box}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          onMissing={() => setBoxMissing(true)}
          className="object-contain"
        />
      </div>

      {/* Upar ki parat: bottle */}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0",
          /* Scroll ke ALAWA har mode mein ek hi niyam: box dikhta hai, aur
             mouse upar aate hi bottle.

             `hovered` asli pointer events se aata hai, kisi media query se
             nahi — isliye detection galat nikle tab bhi mouse wale user ko
             hover milta hai, aur touch pe (jahan hover hota hi nahi) kuch
             badalta nahi. */
          mode !== "scroll" && (hovered ? "opacity-100" : "opacity-0"),
          mode !== "scroll" &&
            !reduced &&
            "transition-opacity duration-500 ease-out",
          smoothing && "transition-[clip-path] duration-400 ease-out",
        )}
        style={
          mode === "scroll"
            ? {
                // scroll shuru hone se pehle progress 0 hi rehta hai → poora box
                clipPath: `inset(0 0 ${(1 - progress) * 100}% 0)`,
              }
            : undefined
        }
      >
        <Media src={bottle} alt="" fill sizes={sizes} className="object-contain" />
      </div>
    </div>
  );
}
