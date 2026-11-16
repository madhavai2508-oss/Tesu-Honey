"use client";

/**
 * − 1 + wala chhota stepper.
 *
 * Ek hi jagah likha hai kyunki teen jagah chahiye: honey card, gift
 * card, aur gift wala popup. Teeno mein ginti ka niyam ek hi hona
 * chahiye — 1 se kam nahi, `max` se zyada nahi.
 *
 * Buttons `disabled` hote hain, gayab nahi. Seema pe pahunchne par
 * button ka gayab ho jaana layout hila deta hai aur user ko lagta hai
 * kuch toot gaya; dhundhla button saaf batata hai ki "bas, itna hi".
 */
export function QtyStepper({
  qty,
  setQty,
  max,
  label,
}: {
  qty: number;
  /**
   * `useState` ka setter hi chahiye, koi saada callback nahi.
   *
   * Wajah: neeche `setQty((q) => ...)` likha hai, `setQty(qty + 1)`
   * nahi. Jaldi-jaldi do click ek hi React batch mein aate hain, aur
   * dono ke andar `qty` ka wahi purana roop dikhta hai — to 1 pe do
   * baar dabane se 3 nahi, 2 hi banta hai. Ek click chup-chaap kho
   * jaata hai. Function wale roop mein React har baar TAAZA ginti
   * deta hai, isliye har click ginta hai.
   */
  setQty: React.Dispatch<React.SetStateAction<number>>;
  max: number;
  /**
   * Screen reader ke liye — "Tulsi Honey quantity".
   *
   * ANGREZI MEIN, Hinglish mein nahi. Page `lang="en"` bolta hai, to
   * screen reader in shabdon ko angrezi ki tarah bolne ki koshish
   * karta hai — "Ek kam" us awaaz mein bekaar nikalta tha. Code ke
   * comment Hinglish hi rehte hain; wo sirf hum padhte hain. Jo
   * user tak pahunche, wo angrezi.
   */
  label: string;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(1, n));

  return (
    <div className="dn-qty" role="group" aria-label={label}>
      <button
        type="button"
        aria-label="Decrease quantity"
        onClick={() => setQty((q) => clamp(q - 1))}
        disabled={qty <= 1}
        className="dn-qty-btn"
      >
        −
      </button>

      {/* aria-live: ginti badalne par screen reader nayi ginti bolta hai,
          bina poora card dobara padhe */}
      <span className="dn-qty-num" aria-live="polite">
        {qty}
      </span>

      <button
        type="button"
        aria-label="Increase quantity"
        onClick={() => setQty((q) => clamp(q + 1))}
        disabled={qty >= max}
        className="dn-qty-btn"
      >
        +
      </button>
    </div>
  );
}
