/**
 * Trust strip ke chaar chhote line-art icons.
 *
 * Ye jaan-bujh ke bahut saral hain — 22px pe koi bhi ghani detail
 * dhabba ban jaati hai. Par language wahi hai jo hero aur botanicals
 * ki hai: patli sepia lakeer, koi fill nahi, thodi organic curve.
 * Isliye ye "modern icon set" jaise nahi, usi drawing ke chhote
 * tukdon jaise lagte hain.
 */

const common = {
  fill: "none" as const,
  stroke: "var(--dn-line)" as const,
  strokeWidth: 1,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

/** 1. Do patte — "100% pure" */
export function LeafIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} {...common}>
      {/* Tana */}
      <path d="M16 29 C16 22, 16 16, 15 9" />
      {/* Daayein patta */}
      <path d="M15.5 14 C21 13, 25 10, 26 5 C20.5 5, 16.5 8, 15.5 14 Z" />
      <path d="M16.5 13 C19.5 11, 22.5 8.5, 25 6" />
      {/* Baayein patta */}
      <path d="M15 20 C10 19.5, 6.5 17, 5.5 12.5 C10.5 12.5, 14 15, 15 20 Z" />
      <path d="M14.5 19 C12 17, 9.5 15, 7 13.5" />
    </svg>
  );
}

/** 2. Paramparik chhatta — "sourced ethically" */
export function HiveIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} {...common}>
      {/* Chhatte ki parat — upar se neeche chaudi hoti hui */}
      <path d="M13 6 C13 4.5, 19 4.5, 19 6" />
      <path d="M11 10 C11 8, 21 8, 21 10" />
      <path d="M9 14.5 C9 12, 23 12, 23 14.5" />
      <path d="M8 19 C8 16.5, 24 16.5, 24 19" />
      <path d="M7.5 23.5 C7.5 21, 24.5 21, 24.5 23.5" />
      {/* Bahri kinara */}
      <path d="M13 6 C9 8, 7 15, 7.5 23.5" />
      <path d="M19 6 C23 8, 25 15, 24.5 23.5" />
      {/* Zameen aur darwaza */}
      <path d="M6.5 23.5 L25.5 23.5" />
      <path d="M14.5 23.5 C14.5 20.5, 17.5 20.5, 17.5 23.5" />
      {/* Ek chhoti madhumakhi */}
      <path d="M25 9 C26.5 8, 27.5 8.5, 28 9.5" />
    </svg>
  );
}

/** 3. Phool — "raw & unfiltered" */
export function FlowerIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} {...common}>
      {/* Paanch petal */}
      <path d="M16 12 C13 8, 13.5 4, 16 3 C18.5 4, 19 8, 16 12 Z" />
      <path d="M17 13 C21.5 11.5, 25 13, 25.5 15.5 C23.5 17.5, 19.5 16.5, 17 13 Z" />
      <path d="M17 15.5 C20 18.5, 20 22.5, 18 24 C15.5 23, 15 19, 17 15.5 Z" />
      <path d="M15 15.5 C12 18, 8.5 17.5, 7 15.5 C8.5 13, 12.5 12.5, 15 15.5 Z" />
      <path d="M15 12.5 C11.5 11, 9 8, 9.5 5.5 C12.5 5.5, 15 8.5, 15 12.5 Z" />
      {/* Kendra */}
      <path d="M16 12.6 C17.4 12.6, 17.4 15.2, 16 15.2 C14.6 15.2, 14.6 12.6, 16 12.6 Z" />
      {/* Tana aur patta */}
      <path d="M16.5 16 C16.5 21, 16 25, 15.5 29" />
      <path d="M16.3 21 C19 20.5, 21 21.5, 21.5 23.5 C19 24.5, 17 23.5, 16.3 21 Z" />
    </svg>
  );
}

/**
 * Social icons — khud banaye hue.
 *
 * Lucide v1 se brand icons (Instagram/Facebook) hata diye gaye hain
 * (`Mail` abhi bhi hai). Waise bhi hand-drawn patli lakeer wale icons
 * is site ke saath Lucide ke standard icons se behtar baithte hain.
 */
export function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...common} strokeWidth={1.3}>
      <rect x={3.5} y={3.5} width={17} height={17} rx={5} />
      <circle cx={12} cy={12} r={4.2} />
      <circle cx={17} cy={7} r={0.9} />
    </svg>
  );
}

export function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...common} strokeWidth={1.3}>
      <rect x={3.5} y={3.5} width={17} height={17} rx={5} />
      {/* "f" — ek hi stroke mein */}
      <path d="M14.6 8.2 h-1.3 a1.7 1.7 0 0 0 -1.7 1.7 V20.5" />
      <path d="M10.2 12.6 h4" />
    </svg>
  );
}

/** 4. Gaon ka ghar + khet — "rooted in rural india" */
export function FarmIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} {...common}>
      {/* Chhat */}
      <path d="M5 14.5 L16 7 L27 14.5" />
      <path d="M6.5 14.5 L25.5 14.5" />
      {/* Chhat ki hatching — pual ka ishaara */}
      <path d="M10 12.2 L9.2 14.4" />
      <path d="M13 10.2 L12.3 14.4" />
      <path d="M16 8.4 L16 14.4" />
      <path d="M19 10.2 L19.7 14.4" />
      <path d="M22 12.2 L22.8 14.4" />
      {/* Deewarein */}
      <path d="M8 14.5 L8 23.5" />
      <path d="M24 14.5 L24 23.5" />
      <path d="M7 23.5 L25 23.5" />
      {/* Darwaza aur khidki */}
      <path d="M14 23.5 L14 18 L18 18 L18 23.5" />
      <path d="M10 17 L12 17 L12 19 L10 19 Z" />
      {/* Saamne khet ki lakeerein */}
      <path d="M4 26 C10 25.3, 22 25.3, 28 26" />
      <path d="M4 28.4 C10 27.7, 22 27.7, 28 28.4" />
      <path d="M9 25.6 L9 28" />
      <path d="M16 25.4 L16 27.8" />
      <path d="M23 25.6 L23 28" />
    </svg>
  );
}
