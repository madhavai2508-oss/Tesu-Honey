/**
 * ─────────────────────────────────────────────────────────────
 *  TESU — orders ko Google Sheet mein daalta hai AUR email bhejta hai
 * ─────────────────────────────────────────────────────────────
 *
 *  LAGANE KA TAREEKA (ek hi baar, ~2 minute)
 *
 *  1. sheets.new kholo — nayi Google Sheet ban jaayegi
 *
 *  2. Extensions → Apps Script
 *
 *  3. Jo bhi code wahan pehle se ho, use hata ke YE POORI FILE paste karo
 *
 *  4. Deploy → New deployment
 *       Type          : Web app
 *       Execute as    : Me
 *       Who has access: Anyone            ← ye zaroori hai
 *     Deploy dabao. Google permission maangega (sheet + email ke liye) —
 *     "Advanced" → "Go to ... (unsafe)" → Allow. Ye aapka apna script hai.
 *
 *  5. Jo URL milega (https://script.google.com/macros/s/.../exec)
 *     bas wahi mujhe bhej dena. Aur kuch nahi chahiye.
 *
 *  Bas. Har confirmed order ek row banega AUR customer ko confirmation
 *  email chali jaayegi.
 *
 *  EMAIL AAPKE GMAIL SE JAATI HAI. Iska matlab:
 *    - koi Resend / SendGrid / domain verification nahi chahiye
 *    - customer "Reply" dabaye to seedha aapke inbox mein aayega
 *    - normal Gmail pe roz 100 email ki limit hai (Workspace pe 1500)
 *
 *  NOTE: Script badalne ke baad hamesha "Deploy → Manage deployments →
 *  edit (pencil) → Version: New version" karna padta hai, warna purana
 *  version hi chalta rehta hai.
 * ─────────────────────────────────────────────────────────────
 */

// ── Isko badlo ────────────────────────────────────────────────

// Ye pehle se bhara hua hai — badalne ki zarurat nahi.
// Website ke GOOGLE_SHEETS_SECRET mein bhi yahi value set ho chuki hai.
const SECRET = "swfLaX8GPalJUjufg9TvnG778BAAZVoH";

// Har order ki copy kis email pe aaye. Khaali chhodoge to script ke
// maalik (yaani aapke apne Gmail) pe chali jaayegi.
const OWNER_EMAIL = "";

// Email mein dikhne wala brand naam
const BRAND = "Tesu";

// Sheet ke andar tab ka naam. Na ho to apne aap ban jaayega.
const TAB_NAME = "Orders";

// ──────────────────────────────────────────────────────────────

const HEADERS = [
  "Date",
  "Payment ID",
  "Order ID",
  "Name",
  "Phone",
  "Email",
  "Address",
  "City",
  "PIN",
  "Items",
  "Subtotal",
  "Shipping",
  "Total",
];

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);

    // Webhook URL public hota hai, isliye secret check zaroori hai —
    // warna koi bhi aapki sheet mein rows daal sakta hai
    if (body.secret !== SECRET) {
      return json({ ok: false, error: "bad secret" });
    }

    const order = body.order;

    // Sheet pehle — ye sabse zaroori hai. Email uske baad.
    appendRow(order);

    // Email fail ho to bhi order record ho chuka hai, isliye alag try mein
    try {
      sendEmails(order);
    } catch (mailErr) {
      console.error("email failed: " + mailErr);
    }

    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function appendRow(o) {
  const sheet = getSheet();
  sheet.appendRow([
    formatDate(o.placedAt),
    o.paymentId,
    o.orderId,
    o.name,
    o.phone,
    o.email,
    o.address,
    o.city,
    o.pincode,
    o.items,
    o.subtotal,
    o.shipping,
    o.total,
  ]);
}

function getSheet() {
  const doc = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = doc.getSheetByName(TAB_NAME);

  if (!sheet) {
    sheet = doc.insertSheet(TAB_NAME);
  }

  // Pehli baar — headers daal do aur unhe freeze kar do
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }

  return sheet;
}

// ── Email ─────────────────────────────────────────────────────

function sendEmails(o) {
  const owner = OWNER_EMAIL || Session.getEffectiveUser().getEmail();

  if (o.email) {
    MailApp.sendEmail({
      to: o.email,
      subject: "Your " + BRAND + " order",
      htmlBody: customerHtml(o),
      name: BRAND,
    });
  }

  MailApp.sendEmail({
    to: owner,
    subject: "New order — " + o.name + " — " + money(o.total),
    htmlBody: ownerHtml(o),
    name: BRAND,
  });
}

function customerHtml(o) {
  const firstName = (o.name || "there").split(" ")[0];

  return (
    '<div style="max-width:520px;margin:0 auto;padding:32px 24px;' +
    'font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.7;color:#111">' +
    '<p style="color:#b78419;font-size:20px;margin:0 0 32px">' +
    esc(BRAND) +
    "</p>" +
    '<h1 style="font-size:24px;font-weight:500;margin:0 0 16px">Thank you, ' +
    esc(firstName) +
    "</h1>" +
    '<p style="margin:0 0 28px">We have received your order and will be in ' +
    "touch when it ships.</p>" +
    itemsTable(o) +
    totalsTable(o) +
    addressBlock(o) +
    '<p style="margin:0 0 6px;color:#666;font-size:13px">Payment reference</p>' +
    '<p style="margin:0;font-family:monospace;font-size:13px">' +
    esc(o.paymentId) +
    "</p>" +
    "</div>"
  );
}

function ownerHtml(o) {
  return (
    '<div style="max-width:520px;margin:0 auto;padding:32px 24px;' +
    'font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.7;color:#111">' +
    '<h1 style="font-size:22px;font-weight:500;margin:0 0 24px">New order</h1>' +
    itemsTable(o) +
    totalsTable(o) +
    addressBlock(o) +
    '<p style="margin:0 0 6px;color:#666;font-size:13px">Payment reference</p>' +
    '<p style="margin:0 0 20px;font-family:monospace;font-size:13px">' +
    esc(o.paymentId) +
    "</p>" +
    '<p style="margin:0"><a href="mailto:' +
    esc(o.email) +
    '">' +
    esc(o.email) +
    "</a> &middot; " +
    esc(o.phone) +
    "</p>" +
    "</div>"
  );
}

function itemsTable(o) {
  const rows = String(o.items || "")
    .split(" | ")
    .filter(function (x) {
      return x;
    })
    .map(function (item) {
      return (
        '<tr><td style="padding:8px 0;border-bottom:1px solid #eee">' +
        esc(item) +
        "</td></tr>"
      );
    })
    .join("");

  return (
    '<table style="width:100%;border-collapse:collapse;margin-bottom:20px">' +
    rows +
    "</table>"
  );
}

function totalsTable(o) {
  const row = function (label, value, bold) {
    return (
      '<tr><td style="padding:5px 0">' +
      label +
      '</td><td style="padding:5px 0;text-align:right' +
      (bold ? ";font-weight:600" : "") +
      '">' +
      value +
      "</td></tr>"
    );
  };

  return (
    '<table style="width:100%;border-collapse:collapse;margin-bottom:28px">' +
    row("Subtotal", money(o.subtotal)) +
    row("Shipping", Number(o.shipping) === 0 ? "Free" : money(o.shipping)) +
    row("Total", money(o.total), true) +
    "</table>"
  );
}

function addressBlock(o) {
  return (
    '<p style="margin:0 0 6px;font-weight:600">Delivering to</p>' +
    '<p style="margin:0 0 28px;color:#555">' +
    esc(o.name) +
    "<br>" +
    esc(o.address) +
    "<br>" +
    esc(o.city) +
    " " +
    esc(o.pincode) +
    "<br>" +
    esc(o.phone) +
    "</p>"
  );
}

// ── Chhote helpers ────────────────────────────────────────────

function money(value) {
  return "₹" + Number(value || 0).toLocaleString("en-IN");
}

function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** ISO timestamp ko sheet ke local time mein padhne layak banata hai */
function formatDate(iso) {
  const d = iso ? new Date(iso) : new Date();
  return Utilities.formatDate(
    d,
    Session.getScriptTimeZone(),
    "yyyy-MM-dd HH:mm:ss",
  );
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
