import type { OrderNotes } from "@/lib/razorpay";

/**
 * Ek confirmed order — Google Sheet aur email, dono isi shape ko lete hain.
 * Ek hi jagah define hai taaki sheet ke columns aur email ka content
 * kabhi alag na ho jaayein.
 */
export type OrderRecord = {
  /** Kab aaya — ISO format, taaki sheet mein sort ho sake */
  placedAt: string;
  paymentId: string;
  orderId: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
  /** "Tulsi Honey x2 | Gift Box (Tulsi + Acacia) x1" */
  items: string;
  subtotal: number;
  shipping: number;
  total: number;
};

export function buildOrderRecord(
  notes: Partial<OrderNotes>,
  ids: { paymentId: string; orderId: string },
): OrderRecord {
  const num = (value: string | undefined) => Number(value ?? 0) || 0;

  return {
    placedAt: new Date().toISOString(),
    paymentId: ids.paymentId,
    orderId: ids.orderId,
    name: notes.name ?? "",
    email: notes.email ?? "",
    phone: notes.phone ?? "",
    address: notes.address ?? "",
    city: notes.city ?? "",
    pincode: notes.pincode ?? "",
    items: notes.items ?? "",
    subtotal: num(notes.subtotal),
    shipping: num(notes.shipping),
    total: num(notes.total),
  };
}
