import crypto from "node:crypto";
import { NextResponse } from "next/server";

/**
 * Payment ke baad Razorpay jo signature bhejta hai use verify karta hai.
 *
 * Ye step skip mat karna — iske bina koi bhi nakli "payment successful"
 * response bhej ke free mein order kar sakta hai.
 *
 * TODO: Verify hone ke baad order ko kahin save karna hai
 *       (database / Google Sheet / email). Neeche marker laga hai.
 */
export async function POST(request: Request) {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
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
    .createHmac("sha256", keySecret)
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

  // TODO: Yahan order save karo — database, Google Sheet, ya confirmation email.
  console.log("[checkout] payment verified:", razorpay_payment_id);

  return NextResponse.json({ ok: true });
}
