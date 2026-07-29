import { NextResponse } from "next/server";

import { calculateTotals, toPaise } from "@/lib/order";
import { commerce } from "@/content/site";

/**
 * Razorpay order banata hai.
 *
 * Zaroori: amount yahan server pe calculate hota hai, client se nahi aata.
 *
 * .env.local mein ye chahiye:
 *   RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
 *   RAZORPAY_KEY_SECRET=xxxxxxxx
 */
export async function POST(request: Request) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return NextResponse.json(
      { error: "Payments are not configured yet." },
      { status: 503 },
    );
  }

  let body: { lines?: unknown; customer?: Record<string, string> };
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
    // Abhi products.ts mein saare prices 0 hain — ₹0 ka payment nahi ban sakta
    return NextResponse.json(
      { error: "Product prices have not been set yet." },
      { status: 400 },
    );
  }

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
    },
    body: JSON.stringify({
      amount: toPaise(totals.total),
      currency: commerce.currency,
      receipt: `tesu_${Date.now()}`,
      notes: {
        items: totals.lines.map((l) => `${l.label} x${l.qty}`).join(", "),
        email: body.customer?.email ?? "",
        phone: body.customer?.phone ?? "",
      },
    }),
  });

  if (!res.ok) {
    console.error("[checkout] Razorpay order failed:", await res.text());
    return NextResponse.json(
      { error: "We could not create the order. Please try again." },
      { status: 502 },
    );
  }

  const order = (await res.json()) as { id: string; amount: number };

  return NextResponse.json({
    orderId: order.id,
    amount: order.amount,
    currency: commerce.currency,
    keyId,
    totals,
  });
}
