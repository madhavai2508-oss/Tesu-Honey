"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { lineId, normalizeLines, type CartLine } from "@/lib/cart-types";

/**
 * Cart — sirf "user ne kya maanga" yaad rakhta hai.
 *
 * Pehle yahan `subtotal` bhi banta tha, products.ts ke daam se. Ab nahi:
 * daam, naam, photo aur quantity limit sab server se aate hain
 * (`useCartPricing`). Store ka kaam bas itna hai ki lines localStorage
 * mein safe rahein, taaki tab band karke wapas aane pe cart bacha rahe.
 */
type CartContextValue = {
  lines: CartLine[];
  /** Total items (quantities jodkar) — gift box ek item ginta hai */
  count: number;
  addProduct: (slug: string, qty?: number) => void;
  /** Gift box — cart mein ek hi line banti hai, chahe usme 2 flavours hon */
  addGift: (slugs: string[], qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  remove: (id: string) => void;
  clear: () => void;
  /** localStorage se load hone tak false — hydration mismatch se bachne ke liye */
  ready: boolean;
};

const CartContext = createContext<CartContextValue | null>(null);
/**
 * JAAN-BUJH KE "tesu." — rebrand ke baad bhi nahi badla.
 *
 * Ye localStorage ki chaabi hai, koi dikhne wala naam nahi. Isse badalte hi
 * har us customer ka cart khaali ho jaata jiska saamaan abhi browser mein
 * pada hai — unke liye bina wajah cart udd jaata. Naam se koi farak nahi
 * padta; ye kisi ko dikhta nahi.
 */
const STORAGE_KEY = "tesu.cart.v2";

/**
 * Bahut bada number bhejne se rokne ke liye ek moti si had.
 * ASLI limit server pe hai (`cart.max_qty_per_product`) — ye sirf isliye hai
 * ki koi localStorage mein 99999 daal ke bekaar request na bheje.
 */
const CLIENT_QTY_CEILING = 99;

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  // Load
  //
  // localStorage sirf browser mein hota hai, server pe nahi. Isliye cart
  // hamesha khaali render hota hai aur mount ke BAAD bharta hai — warna
  // server ka HTML aur client ka HTML alag ho jaate (hydration error).
  //
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only storage; mount pe ek hi baar
      if (raw) setLines(normalizeLines(JSON.parse(raw)));
    } catch {
      // corrupt data — chup-chaap ignore karo
    }
    setReady(true);
  }, []);

  // Save
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // storage full ya blocked — ignore
    }
  }, [lines, ready]);

  const addLine = useCallback((incoming: CartLine) => {
    setLines((prev) => {
      const id = lineId(incoming);
      const exists = prev.some((l) => lineId(l) === id);
      if (exists) {
        return prev.map((l) =>
          lineId(l) === id
            ? { ...l, qty: Math.min(l.qty + incoming.qty, CLIENT_QTY_CEILING) }
            : l,
        );
      }
      return [...prev, { ...incoming, qty: Math.min(incoming.qty, CLIENT_QTY_CEILING) }];
    });
  }, []);

  const addProduct = useCallback(
    (slug: string, qty = 1) => addLine({ kind: "product", slug, qty }),
    [addLine],
  );

  const addGift = useCallback(
    (slugs: string[], qty = 1) => addLine({ kind: "gift", slugs, qty }),
    [addLine],
  );

  const setQty = useCallback((id: string, qty: number) => {
    setLines((prev) =>
      qty <= 0
        ? prev.filter((l) => lineId(l) !== id)
        : prev.map((l) =>
            lineId(l) === id ? { ...l, qty: Math.min(qty, CLIENT_QTY_CEILING) } : l,
          ),
    );
  }, []);

  const remove = useCallback((id: string) => {
    setLines((prev) => prev.filter((l) => lineId(l) !== id));
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const count = useMemo(
    () => lines.reduce((sum, l) => sum + l.qty, 0),
    [lines],
  );

  const value = useMemo(
    () => ({ lines, count, addProduct, addGift, setQty, remove, clear, ready }),
    [lines, count, addProduct, addGift, setQty, remove, clear, ready],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart ko CartProvider ke andar hi use karo");
  return ctx;
}
