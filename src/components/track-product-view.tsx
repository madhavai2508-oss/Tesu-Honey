"use client";

import { useEffect, useRef } from "react";

import { track } from "@/lib/track";

/**
 * Product page khulte hi ek "view" event bhejta hai.
 *
 * Kuch bhi render nahi karta — sirf isliye ek component hai kyunki product
 * page server component hai aur tracking browser mein hi ho sakti hai.
 */
export function TrackProductView({ slug }: { slug: string }) {
  // React strict mode dev me effect do baar chalata hai; ye guard ek hi
  // view bhejta hai, warna dev ke numbers dogune dikhte
  const sent = useRef<string | null>(null);

  useEffect(() => {
    if (sent.current === slug) return;
    sent.current = slug;
    track({ eventType: "view", slug });
  }, [slug]);

  return null;
}
