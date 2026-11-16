"use client";

import { use, useCallback } from "react";

import { InvoicePage } from "@/components/invoice/InvoicePage";
import { adminApi } from "@/lib/admin-api";
import type { InvoiceData } from "@/components/invoice/InvoiceSheet";

/**
 * Admin ka bill view.
 *
 * Kaagaz ka poora dhaancha `InvoiceSheet` mein hai, jo grahak wala
 * page BHI use karta hai. Yahan sirf do baatein alag hain: bill kahan
 * se aata hai (admin token ke saath) aur "wapas" kahan le jaata hai.
 */
export default function AdminInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);

  const load = useCallback(
    () => adminApi.invoice(Number(id)) as Promise<InvoiceData>,
    [id],
  );

  return <InvoicePage load={load} backHref="/admin/orders" backLabel="Orders" />;
}
