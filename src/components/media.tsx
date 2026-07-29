"use client";

import Image from "next/image";
import { useState } from "react";

import { cn } from "@/lib/utils";

type MediaProps = {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** File missing nikli to ye call hota hai — caller apna fallback dikha sakta hai */
  onMissing?: () => void;
} & (
  | { fill: true; width?: never; height?: never }
  | { fill?: false; width: number; height: number }
);

/**
 * next/image ka wrapper.
 *
 * Agar `public/` mein file abhi maujood nahi hai, to iski jagah ek saaf
 * placeholder dikhta hai jisme file ka path likha hota hai. Aap us path pe
 * apni photo daal do — placeholder apne aap gayab ho jaayega, code
 * badalne ki zarurat nahi.
 */
export function Media({
  src,
  alt,
  className,
  sizes,
  priority,
  onMissing,
  fill,
  width,
  height,
}: MediaProps) {
  const [failed, setFailed] = useState(false);

  const markMissing = () => {
    setFailed(true);
    onMissing?.();
  };

  if (failed || !src || src.startsWith("TODO")) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          "flex items-center justify-center bg-brand-tint p-4 text-center",
          fill ? "absolute inset-0 h-full w-full" : "h-full w-full",
          className,
        )}
      >
        <span className="text-body-sm break-all text-ink/40">{src}</span>
      </div>
    );
  }

  if (fill) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes ?? "100vw"}
        priority={priority}
        onError={markMissing}
        className={cn("object-cover", className)}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      priority={priority}
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
    />
  );
}
