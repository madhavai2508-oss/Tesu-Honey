import { cn } from "@/lib/utils";

/**
 * Ek hi jagah ke liye do alag photos — desktop ke liye chaudi (horizontal)
 * aur mobile ke liye lambi (vertical). Browser khud sahi wali download
 * karta hai, dono nahi.
 *
 * Yahan next/image jaan-bujh ke use nahi kiya:
 *   1. Photos pehle hi WebP mein optimize ho chuki hain
 *      (`npm run images` — dekho scripts/place-images.mjs)
 *   2. next/image art direction (alag-alag crop) support nahi karta;
 *      do <Image> chhupa ke rakhne se browser dono download kar leta hai.
 *   3. <picture> se zero JavaScript mein ye kaam ho jaata hai.
 *
 * `ratioClass` har jagah ke hisaab se alag hota hai, jaise
 * "aspect-[941/1672] md:aspect-[1672/941]" — isse layout shift nahi hota.
 */
export function ResponsiveMedia({
  wide,
  tall,
  alt,
  ratioClass,
  priority,
  className,
}: {
  /** Desktop (768px se upar) ki photo */
  wide: string;
  /** Mobile ki photo */
  tall: string;
  alt: string;
  ratioClass: string;
  /** Screen pe pehle se dikhne wali photo ke liye true karo */
  priority?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("relative w-full overflow-hidden", ratioClass, className)}>
      <picture>
        <source media="(min-width: 768px)" srcSet={wide} />
        {/* eslint-disable-next-line @next/next/no-img-element -- upar wajah likhi hai */}
        <img
          src={tall}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </picture>
    </div>
  );
}
