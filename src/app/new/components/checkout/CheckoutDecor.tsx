import Image from "next/image";

/**
 * Checkout ke sajaawati hisse — bee ka raasta, upar-daayein ke phool,
 * aur neeche ka care note.
 *
 * Teeno `aria-hidden` hain: inka koi matlab nahi hai, ye sirf dekhne
 * ki cheez hain. Screen reader pe inka aana form ke beech mein shor
 * daalta.
 */

/**
 * Bee ka dotted raasta.
 *
 * SVG khud likha hai (asset nahi) kyunki ye poori chaudai pe khinchta
 * hai aur `preserveAspectRatio="none"` ke bina har screen pe ratio
 * badalta. Ek chhota loop hai — wahi cheez ise "haath se banaya hua"
 * ehsaas deti hai; seedhi line bas ek border lagti.
 *
 * Bee khud project ka apna asset hai (`bee-flight-flowers.webp` wali
 * hi duniya se), nayi generate nahi ki.
 */
export function BeeTrail() {
  return (
    <div aria-hidden className="dn-co-trail">
      <svg viewBox="0 0 520 90" fill="none" preserveAspectRatio="none">
        <path
          d="M2 62 C 70 62, 96 30, 140 30 C 176 30, 182 62, 150 66
             C 122 70, 118 40, 156 34 C 220 24, 300 52, 372 40
             C 424 31, 452 22, 500 18"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeDasharray="1 7"
        />
      </svg>
      <span className="dn-co-bee">
        <Image
          src="/images/art/bee-flight-flowers.webp"
          alt=""
          fill
          sizes="46px"
          className="object-contain object-left-top"
        />
      </span>
    </div>
  );
}

/**
 * Upar-daayein ke phool — wahi footer wala hive/botanical asset,
 * kaat ke sirf phool wala hissa dikhaya gaya hai (`object-position`
 * se). Naya illustration nahi banaya: reference mein bhi wahi patli
 * antique-gold linework hai jo poori site pe hai.
 */
export function CornerBotanical() {
  return (
    <div aria-hidden className="dn-co-botanical">
      <Image
        src="/images/art/bee-flight-flowers.webp"
        alt=""
        fill
        sizes="320px"
        className="object-contain object-right-top"
      />
    </div>
  );
}

/** Neeche ka chhota care note — bee baayein, phool daayein */
export function CareNote() {
  return (
    <section className="dn-co-care">
      <span aria-hidden className="dn-co-care-art dn-co-care-left">
        <Image
          src="/images/art/bee-flight-flowers.webp"
          alt=""
          fill
          sizes="60px"
          className="object-contain object-left"
        />
      </span>

      <p className="dn-co-care-text">
        Your order is important to us. We pack every jar with care and deliver happiness to your doorstep.
      </p>

      {/* Daayein PHOOL, hive nahi — reference mein yahan nazuk
          botanical hai. Wahi ek asset ke do sire use kiye hain:
          baayein se bee, daayein se phool. */}
      <span aria-hidden className="dn-co-care-art dn-co-care-right">
        <Image
          src="/images/art/bee-flight-flowers.webp"
          alt=""
          fill
          sizes="90px"
          className="object-contain object-right"
        />
      </span>
    </section>
  );
}
