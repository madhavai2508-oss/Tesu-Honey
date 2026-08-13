import { TulsiSprig, AcaciaBranch, WildflowerCluster, BarseemSprig } from "./illustrations";
import type { IllustrationProps } from "./illustrations/constants";

/**
 * Chaaron honey variety ka data — ek hi jagah. Showcase section aur
 * (baad mein) shop grid dono isi se banenge, alag-alag jagah harcode
 * nahi karna.
 */
/**
 * `textOn` — is accent ke upar kaunsa text rang chalega.
 *
 * Guess nahi kiya — har hex ka perceived-brightness nikala hai
 * ((0.299R+0.587G+0.114B)/255). Tulsi/Multiflora/Barseem teeno 0.5 se
 * neeche hain (dark), sirf Acacia upar hai (light) — isliye teen card
 * pe parchment-tone text chahiye, sirf Acacia pe ink.
 */
export const varieties = [
  {
    slug: "tulsi",
    name: "Tulsi",
    accent: "var(--dn-tulsi)",
    textOn: "light",
    bottle: "/images/products/tulsi-bottle.webp",
    botanical: TulsiSprig,
    line: "From basil groves, aromatic and calming.",
  },
  {
    slug: "acacia",
    name: "Acacia",
    accent: "var(--dn-acacia)",
    textOn: "dark",
    bottle: "/images/products/acacia-bottle.webp",
    botanical: AcaciaBranch,
    line: "From the foothills, light and naturally sweet.",
  },
  {
    slug: "multifloral",
    name: "Multiflora",
    accent: "var(--dn-multiflora)",
    textOn: "light",
    bottle: "/images/products/multifloral-bottle.webp",
    botanical: WildflowerCluster,
    line: "Whatever the forest is flowering that month.",
  },
  {
    slug: "barseem",
    name: "Barseem",
    accent: "var(--dn-barseem)",
    textOn: "light",
    bottle: "/images/products/barseem-bottle.webp",
    botanical: BarseemSprig,
    line: "From clover fields, smooth and full-bodied.",
  },
] as const satisfies ReadonlyArray<{
  slug: string;
  name: string;
  accent: string;
  textOn: "light" | "dark";
  bottle: string;
  botanical: (props: IllustrationProps) => React.ReactElement;
  line: string;
}>;
