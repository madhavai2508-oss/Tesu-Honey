"use client";

import { useEffect, useState } from "react";

import { api, ApiError, type CartLineRequest, type PricedCart } from "@/lib/api";
import { useCart } from "@/lib/cart-store";
import { lineId } from "@/lib/cart-types";

/** Ek result, aur wo KIS cart ka hai — dono saath rakhe hain */
type PricingResult = {
  key: string;
  cart: PricedCart | null;
  error: string | null;
};

/**
 * Cart ka asli hisaab server se laata hai.
 *
 * Cart aur checkout dono yahi hook use karte hain, isliye dono jagah ek jaisa
 * number dikhta hai — aur wahi number Razorpay ko bhi jaata hai, kyunki teenon
 * ek hi jagah se aa rahe hain.
 *
 * Server sirf daam nahi batata; wo cart ko theek bhi karta hai — sold out line
 * hata deta hai, limit se zyada quantity ghata deta hai. Wo sab `notices` mein
 * aata hai, jise UI dikhata hai taaki cart chupke se badla hua na lage.
 */
export function useCartPricing(stateCode?: string, couponCode?: string, phone?: string) {
  const { lines, ready, setQty, remove } = useCart();
  const [result, setResult] = useState<PricingResult | null>(null);

  /*
     Notices alag se rakhe jaate hain, cart ke andar se nahi padhe jaate.

     Wajah: jab server koi line hata deta hai ("Multifloral sold out"), hum
     store se bhi wo line hata dete hain. Usse cart badal jaata hai aur ek
     nayi request jaati hai — jiske jawab mein ab koi notice hoti hi nahi,
     kyunki line to ja chuki. Notice ek pal ko dikhkar gayab ho jaati, aur
     user ko kabhi pata hi na chalta ki uske cart se kya nikala gaya.

     Isliye notice tab tak tiki rehti hai jab tak user page pe hai.
  */
  const [notices, setNotices] = useState<string[]>([]);

  const isEmpty = lines.length === 0;

  // `lines` har render pe naya array ho sakta hai, isliye uske CONTENT se
  // key banate hain — warna effect loop mein chala jaayega.
  // State bhi ismein hai kyunki state badalne se GST badalta hai.
  const key = JSON.stringify({ lines, stateCode, couponCode, phone });

  useEffect(() => {
    if (!ready || isEmpty) return;

    let cancelled = false;

    api
      .priceCart(lines as CartLineRequest[], stateCode, couponCode, phone)
      .then((cart) => {
        // Purani request ka jawab naye ke baad aaya to use chhod do,
        // warna purana daam dikhne lagega
        if (cancelled) return;
        setResult({ key, cart, error: null });

        // Nayi notices aayi hon to dikhao; na aayi hon to purani rehne do
        if (cart.notices.length > 0) setNotices(cart.notices);

        /*
           Server ne cart theek kiya ho to store ko bhi wahi bata do.

           Kyun zaroori hai: user 14 jar maang le, server limit 10 pe kaat de.
           Pehle store mein 14 hi pada rehta tha, to header "14" dikhata aur
           cart page "10" — do jagah do alag number. Ab store server wale
           number pe aa jaata hai, isliye poori site ek hi baat kehti hai.

           Ye .then() ke andar hai (effect body mein nahi) taaki cascading
           render na ho. Loop nahi banta: server ka clamp deterministic hai,
           to doosri baar koi antar milta hi nahi aur sync ruk jaata hai.
        */
        const serverQty = new Map(cart.lines.map((l) => [l.lineId, l.qty]));

        for (const line of lines) {
          const id = lineId(line);
          const corrected = serverQty.get(id);

          if (corrected === undefined) {
            // Server ne line hata di — sold out ya product hi nahi raha
            remove(id);
          } else if (corrected !== line.qty) {
            setQty(id, corrected);
          }
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setResult({
          key,
          cart: null,
          error:
            err instanceof ApiError
              ? err.message
              : "We could not load your cart. Please refresh.",
        });
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` mein lines aur stateCode dono ka content hai
  }, [key, ready, isEmpty]);

  // Loading alag state nahi hai — wo bas "jo data hai wo purana hai" ka
  // matlab hai. Isse effect ke andar setState karne ki zarurat nahi padti.
  const settled = result?.key === key;

  return {
    /*
       Refresh ke waqt PURANA cart dikhta rehta hai, khaali screen nahi.
       Quantity badalne pe poora cart gayab hokar "Loading…" aa jaana bura
       lagta hai; isliye purana data rehne dete hain aur `loading` se use
       halka fade kar dete hain.
    */
    cart: isEmpty ? null : (result?.cart ?? null),
    loading: !ready || (!isEmpty && !settled),
    // Error tabhi jab is cart ka jawab aa chuka ho — purane error se
    // naya cart block na ho
    error: isEmpty || !settled ? null : result.error,
    /** Server ne cart mein jo badla — sold out hataya, quantity ghatayi */
    notices,
  };
}
