/*
    India Post ki PIN directory → ek seed migration.

    Input : all-india-pincode CSV (154,797 post office rows)
    Output: backend/src/Tesu.Migrator/Scripts/0018_SeedPincodes.sql

    Kyun migration, koi alag import tool nahi:
      - Ye REFERENCE DATA hai, user ka data nahi — bilkul waise hi jaise
        `0013_SeedReference.sql` mein states aur settings hain.
      - Migration git mein rehti hai, isliye dev aur production dono ko
        BILKUL ek jaisi list milti hai. CSV alag se bhejne pe dono machine
        pe alag version chadh jaane ka khatra rehta.
      - Deploy ka tareeka wahi purana rehta hai: `dotnet run --project
        src/Tesu.Migrator`. Koi nayi command yaad nahi rakhni.

    Ek PIN ke kai post office hote hain (154,797 rows → 19,100 PIN).
    Har PIN ke liye ek hi kataar chahiye, isliye:
      - "Delivery" wale office ko tarjeeh (non-delivery office pe
        saamaan nahi pahunchta)
      - City ke liye Taluk (tehsil/town), na ho to District

    node scripts/gen-pincodes-sql.mjs <csv-path>
*/
import { readFileSync, writeFileSync } from "node:fs";

const SRC = process.argv[2];
const OUT = "../backend/src/Tesu.Migrator/Scripts/0018_SeedPincodes.sql";

/** Dataset ka naam → GST state code (dbo.States) */
const STATE = {
  "JAMMU & KASHMIR": "01",
  "HIMACHAL PRADESH": "02",
  PUNJAB: "03",
  CHANDIGARH: "04",
  UTTARAKHAND: "05",
  HARYANA: "06",
  DELHI: "07",
  RAJASTHAN: "08",
  "UTTAR PRADESH": "09",
  BIHAR: "10",
  SIKKIM: "11",
  "ARUNACHAL PRADESH": "12",
  NAGALAND: "13",
  MANIPUR: "14",
  MIZORAM: "15",
  TRIPURA: "16",
  MEGHALAYA: "17",
  ASSAM: "18",
  "WEST BENGAL": "19",
  JHARKHAND: "20",
  ODISHA: "21",
  // Dataset "CHATTISGARH" likhta hai, GST list "Chhattisgarh"
  CHATTISGARH: "22",
  "MADHYA PRADESH": "23",
  GUJARAT: "24",
  // 26 = donon milkar ek UT ho chuke hain
  "DADRA & NAGAR HAVELI": "26",
  "DAMAN & DIU": "26",
  MAHARASHTRA: "27",
  KARNATAKA: "29",
  GOA: "30",
  LAKSHADWEEP: "31",
  KERALA: "32",
  "TAMIL NADU": "33",
  PONDICHERRY: "34",
  "ANDAMAN & NICOBAR ISLANDS": "35",
  TELANGANA: "36",
  "ANDHRA PRADESH": "37",
};

/* Ladakh (38) 2019 mein bana; ye directory usse purani hai aur Leh/Kargil
   ko abhi bhi J&K mein rakhti hai. GST ke liye ye GALAT hai, isliye
   district se theek kar dete hain. */
const LADAKH_DISTRICTS = new Set(["LEH", "KARGIL", "LEH (LADAKH)"]);

/** Chhota CSV parser — quote ke andar comma sambhalta hai */
function parseCsv(text) {
  const rows = [];
  let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else q = false;
      } else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const raw = parseCsv(readFileSync(SRC, "utf8"));
const header = raw[0].map((h) => h.trim().toLowerCase());
const col = (n) => header.indexOf(n);

const iPin = col("pincode");
const iTaluk = col("taluk");
const iDist = col("districtname");
const iState = col("statename");
const iDelivery = col("deliverystatus");

const byPin = new Map();
const unknownStates = new Set();

for (let r = 1; r < raw.length; r++) {
  const row = raw[r];
  if (!row || row.length < header.length) continue;

  const pin = (row[iPin] ?? "").trim();
  if (!/^\d{6}$/.test(pin)) continue;

  const stateName = (row[iState] ?? "").trim().toUpperCase();
  const district = (row[iDist] ?? "").trim();
  let code = STATE[stateName];
  if (LADAKH_DISTRICTS.has(district.toUpperCase())) code = "38";
  if (!code) { if (stateName && stateName !== "NULL") unknownStates.add(stateName); continue; }

  const isDelivery = (row[iDelivery] ?? "").trim().toLowerCase() === "delivery";
  const city = (row[iTaluk] ?? "").trim() || district;

  const prev = byPin.get(pin);
  // Delivery wala office jeetta hai; warna pehla jo mila
  if (!prev || (isDelivery && !prev.isDelivery)) {
    byPin.set(pin, { pin, city, district, code, isDelivery });
  }
}

const rows = [...byPin.values()].sort((a, b) => a.pin.localeCompare(b.pin));
const esc = (s) => s.replace(/'/g, "''").slice(0, 120);

const head = `/*
    India Post PIN directory — ${rows.length} PIN codes.

    Ye kya theek karta hai:

      Pehle PIN se state ka ANDAAZA lagta tha (pehle do ank dekh kar,
      \`PincodeStateResolver\`). Wo andaaza checkout ko \`confident: false\`
      bhejta tha, city kabhi nahi deta tha, aur 999999 jaisa galat PIN
      bhi "serviceable" nikal jaata tha.

      GST ka poora hisaab STATE pe tika hai (CGST+SGST ya IGST), isliye
      andaaza yahan sirf suvidha ka sawaal nahi — paisa galat ho sakta
      tha. Ab har PIN ka state THEEK hai, exact.

    Iske aane se \`AnyServiceablePincodesAsync\` true ho jaata hai, jiska
    matlab: jo PIN is list mein nahi hai wo ab "not serviceable" hai.
    Ye jaan-bujh ke hai — 19,100 asli PIN ke bahar jo bhi hai wo galat
    PIN hi hai.

    Source : India Post "All India Pincode Directory"
    Banaya : dihat/scripts/gen-pincodes-sql.mjs

    Ek PIN ke kai post office hote hain; yahan har PIN ki EK kataar hai
    (delivery wale office ko tarjeeh). City = taluk/tehsil, warna district.

    Idempotent: dobara chalane pe sirf jo nahi hai wahi jodta hai.
*/
`;

const parts = [head];
const BATCH = 1000;

for (let i = 0; i < rows.length; i += BATCH) {
  const chunk = rows.slice(i, i + BATCH);
  parts.push(
    "INSERT INTO dbo.ServiceablePincodes (Pincode, City, StateCode)\n" +
      "SELECT v.Pincode, v.City, v.StateCode\n" +
      "FROM (VALUES\n" +
      chunk
        .map((r) => `    ('${r.pin}', N'${esc(r.city)}', '${r.code}')`)
        .join(",\n") +
      "\n) AS v (Pincode, City, StateCode)\n" +
      "WHERE NOT EXISTS (SELECT 1 FROM dbo.ServiceablePincodes p WHERE p.Pincode = v.Pincode);\nGO\n",
  );
}

writeFileSync(OUT, parts.join("\n"), "utf8");

console.log(`post office rows : ${raw.length - 1}`);
console.log(`unique PIN codes : ${rows.length}`);
console.log(`states mapped    : ${new Set(rows.map((r) => r.code)).size}`);
console.log(`ladakh PINs      : ${rows.filter((r) => r.code === "38").length}`);
if (unknownStates.size) console.log(`UNMAPPED states  : ${[...unknownStates].join(", ")}`);
console.log(`written          : ${OUT}`);
