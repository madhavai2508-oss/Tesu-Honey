"use client";

import { useEffect, useId, useRef, useState } from "react";

export type PickedAddress = {
  address1: string;
  address2: string;
  city: string;
  state: string;
  pincode: string;
};

type Suggestion = PickedAddress & {
  id: string;
  label: string;
  sublabel: string;
};

/**
 * ─────────────────────────────────────────────────────────────
 *  Address line 1 — Mappls (MapmyIndia) autosuggest ke saath
 * ─────────────────────────────────────────────────────────────
 *  Type karte hi pate ke sujhaav aate hain; ek chunte hi line 1,
 *  line 2, city, state aur pincode — paanchon apne aap bhar jaate
 *  hain.
 *
 *  Do baatein jaan-bujh ke aisi hain:
 *
 *  1. Ye ek NORMAL input bhi hai. Chaabi na ho, internet na ho, ya
 *     Mappls jawab na de — dropdown nahi aata aur user haath se
 *     pata bhar leta hai. Checkout kabhi rukta nahi. (Address ek
 *     aisi cheez hai jahan "search kaam nahi kar raha" ka matlab
 *     "order nahi ho sakta" kabhi nahi hona chahiye.)
 *
 *  2. Chuni hui cheez ko user BAAD MEIN badal sakta hai. Autofill
 *     ke baad saare khaane khule rehte hain — Mappls ka pata aksar
 *     "aas-paas" hota hai, bilkul theek nahi, aur flat number to
 *     usके paas hota hi nahi.
 *
 *  Keyboard: ↑ ↓ se chuno, Enter se lo, Escape se band.
 */
export function AddressAutosuggest({
  id,
  label,
  value,
  onChange,
  onPick,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  onPick: (a: PickedAddress) => void;
  error?: string;
}) {
  const listId = useId();
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  /** Chunav ke turant baad dobara search na chale */
  const skipNext = useRef(false);
  const boxRef = useRef<HTMLDivElement>(null);

  /* Har keystroke pe call nahi — 300ms ruk ke. Mappls ki har call ka
     paisa lagta hai, aur user ke type karte waqt beech ke adhoore
     shabd ka koi matlab bhi nahi hota. */
  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    const q = value.trim();
    let cancelled = false;

    /* Chhoti query wala case bhi ISI timeout ke andar hai, effect ke
       body mein nahi. Effect body mein seedha setState karne se React
       ek ke baad ek render chala deta hai (aur lint bhi rokta hai);
       timeout ke andar wo ek asli "baad mein hone wali" ghatna hai. */
    const t = setTimeout(async () => {
      if (q.length < 3) {
        setItems([]);
        setOpen(false);
        return;
      }
      try {
        const res = await fetch(`/api/address/suggest?q=${encodeURIComponent(q)}`);
        if (cancelled) return;
        // Kuch bhi gadbad ho to chup-chaap saada input bane rehna
        // theek hai — pata bharna kabhi rukna nahi chahiye
        if (!res.ok) {
          setItems([]);
          setOpen(false);
          return;
        }
        const json = (await res.json()) as { suggestions: Suggestion[] };
        if (cancelled) return;
        setItems(json.suggestions ?? []);
        setOpen((json.suggestions ?? []).length > 0);
        setActive(-1);
      } catch {
        if (!cancelled) {
          setItems([]);
          setOpen(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [value]);

  // Bahar click — dropdown band
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  function choose(s: Suggestion) {
    skipNext.current = true;
    onPick({
      address1: s.address1,
      address2: s.address2,
      city: s.city,
      state: s.state,
      pincode: s.pincode,
    });
    setOpen(false);
    setItems([]);
  }

  return (
    <div className={`sx-field${error ? " is-invalid" : ""}`} ref={boxRef}>
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="address-line1"
        placeholder=" "
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (!open || items.length === 0) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => (i + 1) % items.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
          } else if (e.key === "Enter" && active >= 0) {
            // Enter ko form submit karne se rokte hain — yahan uska
            // matlab "ye suggestion lo" hai
            e.preventDefault();
            choose(items[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
      />
      <label htmlFor={id}>{label}</label>

      {open && items.length > 0 && (
        <ul id={listId} role="listbox" className="dn-co-aclist">
          {items.map((s, i) => (
            <li
              key={s.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              // onMouseDown, onClick nahi: click se pehle input ka
              // blur hota hai aur dropdown band ho jaata — chunav
              // kabhi register hi nahi hota
              onMouseDown={(e) => {
                e.preventDefault();
                choose(s);
              }}
              className={`dn-co-acitem${i === active ? " dn-co-acon" : ""}`}
            >
              <span className="dn-co-acname">{s.label}</span>
              <span className="dn-co-acaddr">{s.sublabel}</span>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p id={`${id}-err`} className="sx-field-msg" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
