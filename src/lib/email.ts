import { formatPrice } from "@/content/products";
import { brand, contact } from "@/content/site";
import type { OrderRecord } from "@/lib/order-record";

/**
 * Order confirmation email — customer ko, aur ek copy aapko.
 *
 * Resend use karta hai (https://resend.com) — free tier chhote brand ke
 * liye kaafi hai. Koi SDK nahi, seedha REST call.
 *
 * .env.local:
 *   RESEND_API_KEY=re_...
 *   ORDER_EMAIL_FROM=Tesu <orders@tesuhoney.com>   (domain verified hona chahiye)
 *   ORDER_EMAIL_TO=aapka@email.com                 (aapki copy, optional)
 *
 * Keys na hon to email chhod di jaati hai — order phir bhi complete hota hai.
 */

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function orderHtml(order: OrderRecord): string {
  const rows = order.items
    .split(" | ")
    .filter(Boolean)
    .map(
      (item) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #eee">${escapeHtml(item)}</td></tr>`,
    )
    .join("");

  const line = (label: string, value: string, bold = false) =>
    `<tr>
       <td style="padding:6px 0">${label}</td>
       <td style="padding:6px 0;text-align:right${bold ? ";font-weight:600" : ""}">${value}</td>
     </tr>`;

  return `<!doctype html>
<html><body style="margin:0;background:#fff;color:#111;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.7">
  <div style="max-width:520px;margin:0 auto;padding:40px 24px">
    <p style="color:#b78419;font-size:20px;letter-spacing:.02em;margin:0 0 32px">${brand.name}</p>

    <h1 style="font-size:26px;font-weight:500;margin:0 0 16px">Thank you, ${escapeHtml(order.name.split(" ")[0] || "there")}</h1>
    <p style="margin:0 0 32px">We have received your order and will be in touch when it ships.</p>

    <table style="width:100%;border-collapse:collapse;margin-bottom:24px">${rows}</table>

    <table style="width:100%;border-collapse:collapse;margin-bottom:32px">
      ${line("Subtotal", formatPrice(order.subtotal))}
      ${line("Shipping", order.shipping === 0 ? "Free" : formatPrice(order.shipping))}
      ${line("Total", formatPrice(order.total), true)}
    </table>

    <p style="margin:0 0 8px;font-weight:600">Delivering to</p>
    <p style="margin:0 0 32px;color:#555">
      ${escapeHtml(order.name)}<br>
      ${escapeHtml(order.address)}<br>
      ${escapeHtml(order.city)} ${escapeHtml(order.pincode)}<br>
      ${escapeHtml(order.phone)}
    </p>

    <p style="margin:0 0 8px;color:#555;font-size:14px">Payment reference</p>
    <p style="margin:0 0 32px;font-family:monospace;font-size:14px">${escapeHtml(order.paymentId)}</p>

    <p style="margin:0;color:#555;font-size:14px">
      Questions? Reply to this email or write to ${escapeHtml(contact.email)}.
    </p>
  </div>
</body></html>`;
}

async function send(to: string, subject: string, html: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ORDER_EMAIL_FROM;
  if (!apiKey || !from || !to) return;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ from, to, subject, html }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      console.error("[email] send failed:", res.status, await res.text());
    }
  } catch (err) {
    // Email fail hone se order fail nahi hona chahiye — payment ho chuka hai
    console.error("[email] send error:", err);
  }
}

export async function sendOrderEmails(order: OrderRecord): Promise<void> {
  const html = orderHtml(order);

  await Promise.all([
    send(order.email, `Your ${brand.name} order`, html),
    // Aapki apni copy
    process.env.ORDER_EMAIL_TO
      ? send(
          process.env.ORDER_EMAIL_TO,
          `New order — ${order.name} — ${formatPrice(order.total)}`,
          html,
        )
      : Promise.resolve(),
  ]);
}
