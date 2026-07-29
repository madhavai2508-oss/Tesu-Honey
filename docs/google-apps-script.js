/**
 * ─────────────────────────────────────────────────────────────
 *  TESU — orders ko Google Sheet mein daalne wala script
 * ─────────────────────────────────────────────────────────────
 *
 *  LAGANE KA TAREEKA
 *
 *  1. Ek nayi Google Sheet banao (sheets.new)
 *
 *  2. Extensions → Apps Script
 *
 *  3. Jo bhi code wahan pehle se ho, use hata ke YE POORI FILE paste karo
 *
 *  4. Neeche `SECRET` ki value badal do — koi bhi lamba random string.
 *     Wahi string baad mein website ke env var mein bhi jaayegi.
 *
 *  5. Deploy → New deployment
 *       Type          : Web app
 *       Execute as    : Me
 *       Who has access: Anyone            ← ye zaroori hai
 *     Deploy dabao. Google permission maangega — allow kar dena.
 *
 *  6. Jo URL milega (https://script.google.com/macros/s/.../exec)
 *     use copy karke website ke `.env.local` mein daalo:
 *
 *       GOOGLE_SHEETS_WEBHOOK_URL=<wo URL>
 *       GOOGLE_SHEETS_SECRET=<step 4 wala string>
 *
 *     Vercel pe bhi yahi do env vars daalne hain.
 *
 *  Bas. Har confirmed order apne aap ek nayi row ban jaayega.
 *
 *  NOTE: Script badalne ke baad hamesha "Deploy → Manage deployments →
 *  edit → Version: New version" karna padta hai, warna purana chalta rehta hai.
 * ─────────────────────────────────────────────────────────────
 */

// Isi ko badlo. Website ke GOOGLE_SHEETS_SECRET se BILKUL match hona chahiye.
const SECRET = "badal-ke-koi-lamba-random-string-daalo";

// Sheet ke andar tab ka naam. Na ho to apne aap ban jaayega.
const TAB_NAME = "Orders";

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

    const o = body.order;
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

    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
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
