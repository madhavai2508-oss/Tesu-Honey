import type { OrderRecord } from "@/lib/order-record";

/**
 * Confirmed order ko Google Sheet mein bhejta hai.
 *
 * Tareeka: Apps Script webhook. Aap apni sheet mein ek chhota script paste
 * karke use "web app" ki tarah deploy karte ho, aur uska URL yahan env var
 * mein daal dete ho. Script ki poori copy `docs/google-apps-script.js`
 * mein hai.
 *
 * Google Cloud project, OAuth ya service-account JSON — kuch nahi chahiye.
 *
 * .env.local:
 *   GOOGLE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/.../exec
 *   GOOGLE_SHEETS_SECRET=koi-lamba-random-string   (optional par recommended)
 */
export async function appendOrderToSheet(order: OrderRecord): Promise<void> {
  const url = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
  if (!url) return; // configure nahi hua — chup-chaap chhod do

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        // Script isse check karta hai, taaki koi aur aapki sheet mein
        // rows na daal sake (webhook URL public hota hai)
        secret: process.env.GOOGLE_SHEETS_SECRET ?? "",
        order,
      }),
      // Apps Script kabhi-kabhi slow hota hai; order to already ho chuka hai,
      // isliye hum yahan lamba intezaar nahi karte
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      console.error("[sheets] append failed:", res.status, await res.text());
    }
  } catch (err) {
    // Sheet fail hone se order fail nahi hona chahiye — payment ho chuka hai
    console.error("[sheets] append error:", err);
  }
}
