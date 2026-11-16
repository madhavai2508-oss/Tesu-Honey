"use client";

import { use, useCallback } from "react";

import { InvoicePage } from "@/components/invoice/InvoicePage";
import { api } from "@/lib/api";
import type { InvoiceData } from "@/components/invoice/InvoiceSheet";

/**
 * Grahak ka apna bill — /orders/{id}/invoice
 *
 * Sign-in ki zaroorat NAHI. Order ka public id ek aisa random GUID
 * hai jise koi guess nahi kar sakta, aur usi id pe confirmation page
 * bhi pehle se order dikhata hai — matlab yahan koi nayi cheez khuli
 * nahi ho rahi, wahi order ek bill ki shakal mein hai.
 *
 * Login na maangna jaan-bujh ke hai: bill sabse zyada usi minute
 * chahiye hota hai jab paisa kata hai, aur tab tak zyaadatar log
 * sign-in kiye hi nahi hote. Jis bill tak pahunchne ke liye pehle
 * khaata banana pade, wo bill kaam ka nahi.
 */
export default function CustomerInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const load = useCallback(() => api.invoice(id) as Promise<InvoiceData>, [id]);

  return <InvoicePage load={load} backHref={`/orders/${id}`} backLabel="Back to order" />;
}
