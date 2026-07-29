"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  lineId,
  linePrice,
  maxQty,
  normalizeLines,
  type CartLine,
} from "@/lib/cart-types";

type CartContextValue = {
  lines: CartLine[];
  /** Total items (quantities jodkar) — gift box ek item ginta hai */
  count: number;
  /** Total rupees mein */
  subtotal: number;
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
const STORAGE_KEY = "tesu.cart.v2";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  // Load
  //
  // localStorage sirf browser mein hota hai, server pe nahi. Isliye cart
  // hamesha khaali render hota hai aur mount ke BAAD bharta hai — warna
  // server ka HTML aur client ka HTML alag ho jaate (hydration error).
  // Yahi wajah hai ki `ready` flag bhi hai: usse pehle UI 0 items dikhata hai.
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

  /**
   * Jo line pehle se hai uski qty badha do, warna nayi line jodo.
   * Quantity limit se upar kabhi nahi jaati.
   */
  const addLine = useCallback((incoming: CartLine) => {
    setLines((prev) => {
      const id = lineId(incoming);
      const exists = prev.some((l) => lineId(l) === id);
      if (exists) {
        return prev.map((l) =>
          lineId(l) === id
            ? { ...l, qty: Math.min(l.qty + incoming.qty, maxQty(l)) }
            : l,
        );
      }
      return [...prev, { ...incoming, qty: Math.min(incoming.qty, maxQty(incoming)) }];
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
            lineId(l) === id ? { ...l, qty: Math.min(qty, maxQty(l)) } : l,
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

  const subtotal = useMemo(
    () => lines.reduce((sum, l) => sum + linePrice(l) * l.qty, 0),
    [lines],
  );

  const value = useMemo(
    () => ({
      lines,
      count,
      subtotal,
      addProduct,
      addGift,
      setQty,
      remove,
      clear,
      ready,
    }),
    [lines, count, subtotal, addProduct, addGift, setQty, remove, clear, ready],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart ko CartProvider ke andar hi use karo");
  return ctx;
}
