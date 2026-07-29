import { commerce } from "@/content/site";
import type { OrderTotals } from "@/lib/order";

/**
 * Razorpay ke saath baat-cheet. Koi SDK nahi — seedhi REST API,
 * taaki ek aur dependency na jude aur gateway badalna aasaan rahe.
 */

const API = "https://api.razorpay.com/v1";

export type RazorpayKeys = { keyId: string; keySecret: string };

/** .env.local mein keys hain ya nahi */
export function getKeys(): RazorpayKeys | null {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

function authHeader({ keyId, keySecret }: RazorpayKeys) {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

export type Customer = {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
};

/** Razorpay ka har note value 256 characters se chhota hona chahiye */
function trim(value: string): string {
  return value.slice(0, 250);
}

/**
 * Order ki poori detail `notes` mein bhar dete hain.
 *
 * Kyun: payment ke baad verify wale step pe hume ye details chahiye
 * (Google Sheet aur email ke liye), par client se dobara lena bharosemand
 * nahi hota — koi bhi wo request badal sakta hai. Razorpay ke paas ye
 * data HUM ne likha hai, isliye wapas padhne pe wahi milta hai jo hum ne
 * bheja tha. Iske liye alag database rakhne ki zarurat nahi padi.
 */
export function buildNotes(customer: Customer, totals: OrderTotals) {
  return {
    name: trim(customer.name),
    email: trim(customer.email),
    phone: trim(customer.phone),
    address: trim(customer.address),
    city: trim(customer.city),
    pincode: trim(customer.pincode),
    items: trim(totals.lines.map((l) => `${l.label} x${l.qty}`).join(" | ")),
    subtotal: String(totals.subtotal),
    shipping: String(totals.shipping),
    total: String(totals.total),
  };
}

export type OrderNotes = ReturnType<typeof buildNotes>;

export async function createOrder(
  keys: RazorpayKeys,
  amountPaise: number,
  notes: OrderNotes,
): Promise<{ id: string; amount: number } | null> {
  const res = await fetch(`${API}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: authHeader(keys),
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: commerce.currency,
      receipt: `tesu_${Date.now()}`,
      notes,
    }),
  });

  if (!res.ok) {
    console.error("[razorpay] order create failed:", await res.text());
    return null;
  }

  return (await res.json()) as { id: string; amount: number };
}

/** Payment ke baad order wapas padhna — notes isi se milte hain */
export async function fetchOrder(
  keys: RazorpayKeys,
  orderId: string,
): Promise<{ id: string; amount: number; notes: Partial<OrderNotes> } | null> {
  const res = await fetch(`${API}/orders/${orderId}`, {
    headers: { Authorization: authHeader(keys) },
    cache: "no-store",
  });

  if (!res.ok) {
    console.error("[razorpay] order fetch failed:", await res.text());
    return null;
  }

  return (await res.json()) as {
    id: string;
    amount: number;
    notes: Partial<OrderNotes>;
  };
}
