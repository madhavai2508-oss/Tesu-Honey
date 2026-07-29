import crypto from "node:crypto";
import { NextResponse } from "next/server";

import { buildOrderRecord } from "@/lib/order-record";
import { fetchOrder, getKeys } from "@/lib/razorpay";
import { appendOrderToSheet } from "@/lib/sheets";

/**
 * Payment ke baad ka step.
 *
 *  1. Razorpay ka signature verify karta hai. Ye skip mat karna — iske bina
 *     koi bhi nakli "payment successful" bhej ke free mein order kar sakta hai.
 *  2. Order ko Razorpay se wapas padhta hai. Uske `notes` mein wahi customer
 *     details hain jo humne khud checkout ke waqt likhi thi, isliye unpe
 *     bharosa kiya jaa sakta hai.
 *  3. Order Google Sheet ko bhejta hai. Wahi Apps Script row bhi daalta
 *     hai aur confirmation email bhi bhejta hai.
 *
 * Step 3 jaan-bujh ke "fail ho jaaye to bhi chalega" hai —
 * payment ho chuka hai, to sheet ya email ki dikkat se user ko error
 * dikhana galat hoga. Wo log ho jaata hai.
 */
export async function POST(request: Request) {
  const keys = getKeys();
  if (!keys) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  let body: {
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const expected = crypto
    .createHmac("sha256", keys.keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(razorpay_signature, "utf8");

  const valid =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!valid) {
    return NextResponse.json({ error: "Signature invalid" }, { status: 400 });
  }

  // ---- Yahan se aage payment pakka ho chuka hai ----

  const order = await fetchOrder(keys, razorpay_order_id);
  if (!order) {
    // Payment sahi hai par details nahi mil payi. User ko success dikhao,
    // aur log se hum manually dhoondh lenge.
    console.error("[checkout] verified but order fetch failed:", razorpay_order_id);
    return NextResponse.json({ ok: true });
  }

  const record = buildOrderRecord(order.notes, {
    paymentId: razorpay_payment_id,
    orderId: razorpay_order_id,
  });

  console.log("[checkout] order confirmed:", record.paymentId, record.total);

  // Sheet aur confirmation email dono yahi ek call karti hai — email
  // Apps Script ke andar se jaati hai (docs/google-apps-script.js).
  await appendOrderToSheet(record);

  return NextResponse.json({ ok: true, paymentId: record.paymentId });
}
