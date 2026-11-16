"use client";

import Image from "next/image";

import "./invoice.css";

/**
 * ─────────────────────────────────────────────────────────────
 *  TAX INVOICE — ek hi kaagaz, do jagah
 * ─────────────────────────────────────────────────────────────
 *  Admin portal aur grahak ka apna page, dono YAHI component
 *  chhapte hain. Do copy hoti to ek din tak dono alag ho jaatin —
 *  aur do alag dikhne wale bill ek hi order ke, ye wo galti hai
 *  jiska jawab audit mein dena mushkil hota hai.
 *
 *  Yahan koi hisaab NAHI hota. Ek bhi aankda jodta-ghatata nahi:
 *  sab kuch server se aaya hua hai aur us din freeze ho gaya tha
 *  jis din bill bana. Agar ye page apne aap kuch ginta, to kal daam
 *  ya GST badalne pe purana bill naye number dikhane lagta — aur
 *  grahak ke paas padi copy se mel khana band kar deta.
 *
 *  Jo cheezein bill.md ne mana ki hain — signature, "amount in
 *  words", payment ka alag box, bank details — yahan hain hi nahi.
 * ─────────────────────────────────────────────────────────────
 */

export type InvoiceData = {
  invoice: {
    invoiceNumber: string;
    invoiceDate: string;
    sellerLegalName: string;
    sellerGstin: string | null;
    sellerAddress: string;
    buyerName: string;
    buyerAddress: string;
    buyerGstin: string | null;
    placeOfSupplyCode: string;
    taxableValue: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    grandTotal: number;
  };
  seller: {
    fssai: string | null;
    email: string | null;
    phone: string | null;
    website: string | null;
  };
  orderNumber: string;
  orderPlacedAt: string;
  buyerPhone: string;
  placeOfSupplyName: string;
  isInterState: boolean;
  lines: {
    productName: string;
    size: string | null;
    hsnCode: string | null;
    qty: number;
    unitPrice: number;
    /** Optional: an older API build does not send it. See `grossOf` below. */
    grossAmount?: number;
    discount: number;
    gstRatePercent: number;
    taxableValue: number;
    taxAmount: number;
    lineTotal: number;
  }[];
  itemsSubtotal: number;
  discountAmount: number;
  couponCode: string | null;
  shippingCharge: number;
  roundOff: number;
  paymentStatus: string;
  paymentMethod: string | null;
  paymentReference: string | null;
};

export function InvoiceSheet({ data }: { data: InvoiceData }) {
  const { invoice, seller, lines } = data;

  return (
    <article className="dih-sheet flex flex-col">
      {/* ---- Sar ------------------------------------------------ */}
      <header className="iv-head">
        {/* Brand ki apni original file, site wali crop nahi — bill ek
            baahar jaane wala dastaavez hai, aur uspar logo wahi hona
            chahiye jo brand ne diya hai. */}
        <Image
          src="/images/dihat-logo-original.png"
          alt="Dihat — Rooted in Rural India"
          width={2943}
          height={1357}
          className="iv-logo"
          priority
        />

        <div>
          <p className="iv-title iv-serif">TAX INVOICE</p>
          <div className="iv-title-rule" />
          <dl className="iv-meta">
            <dt>Invoice No.</dt>
            <dd aria-hidden="true">:</dd>
            <dd>{invoice.invoiceNumber}</dd>

            <dt>Invoice Date</dt>
            <dd aria-hidden="true">:</dd>
            <dd>{formatDate(invoice.invoiceDate)}</dd>

            <dt>Order ID</dt>
            <dd aria-hidden="true">:</dd>
            <dd>{data.orderNumber}</dd>

            <dt>Order Date</dt>
            <dd aria-hidden="true">:</dd>
            <dd>{formatDate(data.orderPlacedAt)}</dd>
          </dl>
        </div>
      </header>

      {/* ---- Bechne wala --------------------------------------- */}
      <section className="iv-seller">
        <p className="iv-seller-name">Sold by: {invoice.sellerLegalName}</p>
        <p>Regd. Address: {invoice.sellerAddress}</p>

        {invoice.sellerGstin && (
          <p className="iv-fact">
            <b>GSTIN:</b> {invoice.sellerGstin}
          </p>
        )}
        {seller.fssai && (
          <p className="iv-fact">
            <b>FSSAI Licence No.:</b> {seller.fssai}
          </p>
        )}
        <p className="iv-fact">
          {seller.email && (
            <>
              <b>Email:</b> {seller.email}
            </>
          )}
          {seller.email && seller.phone && "   |   "}
          {seller.phone && (
            <>
              <b>Phone:</b> {seller.phone}
            </>
          )}
        </p>
        {seller.website && (
          <p className="iv-fact">
            <b>Website:</b> {seller.website}
          </p>
        )}
      </section>

      <div className="iv-rule" />

      {/* ---- Kise bheja, kise bill ------------------------------
          Checkout ek hi pata poochta hai, isliye dono khaane wahi
          pata dikhate hain. Ye kami nahi, design hai — alag billing
          address tab hi maangna chahiye jab wo sach mein alag ho
          sakta ho, warna ek hi baat do baar bharwana hai. */}
      <section className="iv-parties">
        <div className="iv-party">
          <p className="iv-label">Bill To</p>
          <p className="iv-party-name">{invoice.buyerName}</p>
          <p>{invoice.buyerAddress}</p>
          {/* Rajya ka NAAM, code nahi. "23" grahak ke liye kuch bhi nahi
              hai; "Madhya Pradesh" wo cheez hai jise wo padh ke check kar
              sakta hai. Code ab sirf supply wale khaane mein bacha hai,
              jahan hisaab-kitaab wale use dhoondhte hain. */}
          <p className="iv-fact">
            <b>State:</b> {data.placeOfSupplyName}
          </p>
          {invoice.buyerGstin && (
            <p className="iv-fact">
              <b>GSTIN:</b> {invoice.buyerGstin}
            </p>
          )}
        </div>

        <div className="iv-party">
          <p className="iv-label">Ship To</p>
          <p className="iv-party-name">{invoice.buyerName}</p>
          <p>{invoice.buyerAddress}</p>
          <p className="iv-fact">
            <b>Phone:</b> {data.buyerPhone}
          </p>
        </div>
      </section>

      {/* ---- Saamaan -------------------------------------------- */}
      <table className="iv-items">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Product / Description</th>
            <th scope="col" className="iv-mid">
              HSN
            </th>
            <th scope="col" className="iv-mid">
              Qty
            </th>
            <th scope="col">Unit Price (₹)</th>
            <th scope="col">Total Price (₹)</th>
            <th scope="col">Discount (₹)</th>
            <th scope="col">Taxable Value (₹)</th>
            <th scope="col" className="iv-mid">
              GST %
            </th>
            <th scope="col">Tax Amount (₹)</th>
            {/* "Total" do baar nahi. Upar wala Total Price saamaan ka
                daam hai; ye wo raqam hai jo is line pe sach mein deni
                hai — chhoot ghata ke, tax jod ke. */}
            <th scope="col">Net Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, i) => (
            <tr key={`${line.productName}-${i}`}>
              <td>{i + 1}</td>
              <td>
                <span className="iv-item-name">{line.productName}</span>
                {line.size && <span className="iv-item-sub"> · {line.size}</span>}
              </td>
              <td className="iv-mid">{line.hsnCode ?? "—"}</td>
              <td className="iv-mid">{line.qty}</td>
              <td>{money(line.unitPrice)}</td>
              {/* Qty × unit price, discount se PEHLE. Ye wahi ek aankda hai
                  jise grahak apne dimaag mein jaanch leta hai — baaki sab
                  (taxable value, tax) uske liye hisaab hai, bharosa. */}
              <td>{money(grossOf(line))}</td>
              <td>{money(line.discount)}</td>
              <td>{money(line.taxableValue)}</td>
              <td className="iv-mid">{rate(line.gstRatePercent)}%</td>
              <td>{money(line.taxAmount)}</td>
              <td>{money(line.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* ---- Tathya aur hisaab ---------------------------------- */}
      <section className="iv-foot">
        <div>
          <div className="iv-facts">
            <p className="iv-label">Supply &amp; Payment</p>
            <dl>
              <dt>Place of Supply</dt>
              <dd>
                {data.placeOfSupplyName} ({invoice.placeOfSupplyCode})
              </dd>

              <dt>Reverse Charge</dt>
              <dd>No</dd>

              <dt>Payment Status</dt>
              <dd>{data.paymentStatus}</dd>

              {data.paymentMethod && (
                <>
                  <dt>Payment Method</dt>
                  <dd>{data.paymentMethod}</dd>
                </>
              )}

              {data.paymentReference && (
                <>
                  <dt>Payment ID</dt>
                  <dd>{data.paymentReference}</dd>
                </>
              )}

              <dt>Customer Phone</dt>
              <dd>{data.buyerPhone}</dd>
            </dl>
          </div>
        </div>

        <div className="iv-totals">
          <div>
            <span>Subtotal</span>
            <span>₹ {money(data.itemsSubtotal)}</span>
          </div>

          {data.discountAmount > 0 && (
            <div className="iv-off">
              <span>Discount{data.couponCode ? ` (${data.couponCode})` : ""}</span>
              <span>− ₹ {money(data.discountAmount)}</span>
            </div>
          )}

          <div>
            <span>Shipping</span>
            <span>₹ {money(data.shippingCharge)}</span>
          </div>

          <div className="iv-sum">
            <span>Taxable Value</span>
            <span>₹ {money(invoice.taxableValue)}</span>
          </div>

          {/* Ek hi rate ho to wo likh dete hain. Alag-alag rate wale
              saamaan ek bill pe hon to rate likhna jhooth hoga —
              tab sirf "CGST" likhte hain. */}
          {data.isInterState ? (
            <div>
              <span>IGST{gstLabel(lines, 1)}</span>
              <span>₹ {money(invoice.igstAmount)}</span>
            </div>
          ) : (
            <>
              <div>
                <span>CGST{gstLabel(lines, 2)}</span>
                <span>₹ {money(invoice.cgstAmount)}</span>
              </div>
              <div>
                <span>SGST{gstLabel(lines, 2)}</span>
                <span>₹ {money(invoice.sgstAmount)}</span>
              </div>
            </>
          )}

          {data.roundOff !== 0 && (
            <div className="iv-sum">
              <span>Round Off</span>
              <span>
                {data.roundOff < 0 ? "− " : ""}₹ {money(Math.abs(data.roundOff))}
              </span>
            </div>
          )}

          <div className="iv-grand">
            <span>Grand Total</span>
            <span>₹ {money(invoice.grandTotal)}</span>
          </div>
        </div>
      </section>

      {/* ---- Footer --------------------------------------------- */}
      <footer className="iv-footer">
        <div className="iv-footer-rule" />
        {/* Logo pe jo likha hai wahi yahan bhi. Do alag tagline ek hi
            kaagaz pe do alag brand jaisi padhti hain. */}
        <p className="iv-brand">
          <b>DIHAT</b> <span>—</span> Rooted in Rural India
        </p>
        <p className="iv-contacts">
          {seller.website && <span>{seller.website}</span>}
          {seller.email && <span>{seller.email}</span>}
          {seller.phone && <span>{seller.phone}</span>}
        </p>
        <p className="iv-thanks">Thank you for choosing Dihat.</p>
        <p className="iv-generated">ELECTRONICALLY GENERATED INVOICE</p>
      </footer>
    </article>
  );
}

/**
 * Line ka gross — server se, aur na mile to qty × unit price.
 *
 * Ye is component ka "koi hisaab nahi" wala niyam todta nahi. Wo niyam
 * TAX aur TOTAL ke liye hai — wo aankde us din freeze hue the jab bill
 * bana, aur unhe dobara ginna matlab grahak ki copy se alag ho jaana.
 * Gross wo ek aankda hai jise koi bhi khud jod ke dekh leta hai; usme
 * chhupane ko kuch hai hi nahi.
 *
 * Fallback ki zaroorat is liye padi ki frontend pehle deploy ho raha
 * hai aur API baad mein. Us beech ke waqt mein bill ka crash ho jaana
 * is chhoti si ginti se kahin bura hai.
 */
function grossOf(line: InvoiceData["lines"][number]) {
  return line.grossAmount ?? line.unitPrice * line.qty;
}

/** Paise hamesha dikhte hain — bill pe "1,677.8" adha likha lagta hai. */
function money(value: number) {
  return value.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** 5.00 ko "5" likhte hain, 2.50 ko "2.5" — bekaar ke zero hata ke. */
function rate(value: number) {
  return Number(value.toFixed(2)).toString();
}

/**
 * "@ 2.5%" — sirf tab jab bill ke SAARE saamaan ek hi rate pe hon.
 *
 * Alag-alag rate hone pe koi ek rate likhna galat aankda chhaap dena
 * hai, isliye tab label khaali rehta hai aur rate har line ke saamne
 * table mein waise bhi likha hua hai.
 */
function gstLabel(lines: InvoiceData["lines"], split: number) {
  const rates = new Set(lines.map((l) => l.gstRatePercent));
  if (rates.size !== 1) return "";

  const only = [...rates][0] / split;
  return ` @ ${rate(only)}%`;
}

/** 17 May 2025 — Indian bill pe wahi padha jaata hai. */
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
