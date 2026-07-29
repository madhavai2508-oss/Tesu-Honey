import { NextResponse } from "next/server";

import { commerce } from "@/content/site";
import { calculateTotals, toPaise } from "@/lib/order";
import { buildNotes, createOrder, getKeys, type Customer } from "@/lib/razorpay";

/**
 * Razorpay order banata hai.
 *
 * Do zaroori baatein:
 *  1. Amount YAHAN server pe products.ts se calculate hota hai, client se
 *     nahi aata — warna koi bhi browser mein price badal ke sasta order
 *     kar leta.
 *  2. Customer ki details order ke `notes` mein chali jaati hain. Payment
 *     ke baad verify wala step unhe wapas padhta hai (Google Sheet aur
 *     email ke liye), isliye alag database ki zarurat nahi padti.
 *
 * .env.local mein chahiye:
 *   RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
 *   RAZORPAY_KEY_SECRET=xxxxxxxx
 */
export async function POST(request: Request) {
  const keys = getKeys();
  if (!keys) {
    return NextResponse.json(
      { error: "Payments are not configured yet." },
      { status: 503 },
    );
  }

  let body: { lines?: unknown; customer?: Partial<Customer> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const totals = calculateTotals(body.lines);

  if (totals.lines.length === 0) {
    return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
  }

  if (totals.total <= 0) {
    return NextResponse.json(
      { error: "Product prices have not been set yet." },
      { status: 400 },
    );
  }

  const c = body.customer ?? {};
  const customer: Customer = {
    name: (c.name ?? "").trim(),
    email: (c.email ?? "").trim(),
    phone: (c.phone ?? "").trim(),
    address: (c.address ?? "").trim(),
    city: (c.city ?? "").trim(),
    pincode: (c.pincode ?? "").trim(),
  };

  // Client pe bhi validation hai, par usko bypass kiya jaa sakta hai
  if (!customer.name || !customer.email || !customer.phone || !customer.address) {
    return NextResponse.json(
      { error: "Please fill in your delivery details." },
      { status: 400 },
    );
  }

  const order = await createOrder(
    keys,
    toPaise(totals.total),
    buildNotes(customer, totals),
  );

  if (!order) {
    return NextResponse.json(
      { error: "We could not create the order. Please try again." },
      { status: 502 },
    );
  }

  return NextResponse.json({
    orderId: order.id,
    amount: order.amount,
    currency: commerce.currency,
    keyId: keys.keyId,
    totals,
  });
}
