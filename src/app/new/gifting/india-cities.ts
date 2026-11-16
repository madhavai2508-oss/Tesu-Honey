/**
 * ─────────────────────────────────────────────────────────────
 *  INDIAN CITIES — THE CITY FIELD'S LIST
 * ─────────────────────────────────────────────────────────────
 *  The contact step asks for a city, and free text let anything
 *  through ("hibk"). A corporate gifting buyer is in a business city,
 *  so the field is a search over this list: every state and union
 *  territory capital, every million-plus city, and the tier-2 and
 *  industrial towns where companies actually send Diwali gifts —
 *  Madhya Pradesh, Dihat's home, in more depth.
 *
 *  Stored on the lead as its label, "Indore, Madhya Pradesh", so the
 *  sales team sees the state without asking. `aka` holds the older or
 *  everyday names people still type — Bangalore, Gurgaon, Baroda — so
 *  search finds the city under either.
 *
 *  Shared by the form and the API route: the server accepts only a
 *  label from this list.
 * ─────────────────────────────────────────────────────────────
 */

export type IndianCity = {
  name: string;
  state: string;
  aka?: string[];
};

const AP = "Andhra Pradesh";
const AS = "Assam";
const BR = "Bihar";
const CG = "Chhattisgarh";
const GA = "Goa";
const GJ = "Gujarat";
const HR = "Haryana";
const HP = "Himachal Pradesh";
const JH = "Jharkhand";
const KA = "Karnataka";
const KL = "Kerala";
const MP = "Madhya Pradesh";
const MH = "Maharashtra";
const OD = "Odisha";
const PB = "Punjab";
const RJ = "Rajasthan";
const TN = "Tamil Nadu";
const TS = "Telangana";
const UP = "Uttar Pradesh";
const UK = "Uttarakhand";
const WB = "West Bengal";

export const INDIAN_CITIES: readonly IndianCity[] = [
  /* Union territories */
  { name: "Delhi", state: "Delhi", aka: ["New Delhi", "NCR"] },
  { name: "Chandigarh", state: "Chandigarh" },
  { name: "Puducherry", state: "Puducherry", aka: ["Pondicherry"] },
  { name: "Srinagar", state: "Jammu and Kashmir" },
  { name: "Jammu", state: "Jammu and Kashmir" },
  { name: "Leh", state: "Ladakh" },
  { name: "Port Blair", state: "Andaman and Nicobar Islands", aka: ["Sri Vijaya Puram"] },
  { name: "Daman", state: "Dadra and Nagar Haveli and Daman and Diu" },
  { name: "Silvassa", state: "Dadra and Nagar Haveli and Daman and Diu" },
  { name: "Kavaratti", state: "Lakshadweep" },

  /* Andhra Pradesh */
  { name: "Visakhapatnam", state: AP, aka: ["Vizag"] },
  { name: "Vijayawada", state: AP },
  { name: "Guntur", state: AP },
  { name: "Nellore", state: AP },
  { name: "Kurnool", state: AP },
  { name: "Tirupati", state: AP },
  { name: "Kakinada", state: AP },
  { name: "Rajahmundry", state: AP, aka: ["Rajamahendravaram"] },
  { name: "Kadapa", state: AP },
  { name: "Anantapur", state: AP },
  { name: "Amaravati", state: AP },
  { name: "Eluru", state: AP },
  { name: "Ongole", state: AP },

  /* North-east */
  { name: "Itanagar", state: "Arunachal Pradesh" },
  { name: "Guwahati", state: AS, aka: ["Dispur"] },
  { name: "Dibrugarh", state: AS },
  { name: "Silchar", state: AS },
  { name: "Jorhat", state: AS },
  { name: "Tezpur", state: AS },
  { name: "Imphal", state: "Manipur" },
  { name: "Shillong", state: "Meghalaya" },
  { name: "Aizawl", state: "Mizoram" },
  { name: "Kohima", state: "Nagaland" },
  { name: "Dimapur", state: "Nagaland" },
  { name: "Gangtok", state: "Sikkim" },
  { name: "Agartala", state: "Tripura" },

  /* Bihar */
  { name: "Patna", state: BR },
  { name: "Gaya", state: BR },
  { name: "Bhagalpur", state: BR },
  { name: "Muzaffarpur", state: BR },
  { name: "Darbhanga", state: BR },
  { name: "Purnia", state: BR },
  { name: "Begusarai", state: BR },

  /* Chhattisgarh */
  { name: "Raipur", state: CG },
  { name: "Bhilai", state: CG },
  { name: "Durg", state: CG },
  { name: "Bilaspur", state: CG },
  { name: "Korba", state: CG },

  /* Goa */
  { name: "Panaji", state: GA, aka: ["Panjim"] },
  { name: "Margao", state: GA, aka: ["Madgaon"] },
  { name: "Vasco da Gama", state: GA },
  { name: "Mapusa", state: GA },

  /* Gujarat */
  { name: "Ahmedabad", state: GJ },
  { name: "Surat", state: GJ },
  { name: "Vadodara", state: GJ, aka: ["Baroda"] },
  { name: "Rajkot", state: GJ },
  { name: "Gandhinagar", state: GJ },
  { name: "Bhavnagar", state: GJ },
  { name: "Jamnagar", state: GJ },
  { name: "Junagadh", state: GJ },
  { name: "Anand", state: GJ },
  { name: "Vapi", state: GJ },
  { name: "Bharuch", state: GJ },
  { name: "Ankleshwar", state: GJ },
  { name: "Gandhidham", state: GJ },
  { name: "Morbi", state: GJ },
  { name: "Mehsana", state: GJ },
  { name: "Navsari", state: GJ },
  { name: "Valsad", state: GJ },

  /* Haryana */
  { name: "Gurugram", state: HR, aka: ["Gurgaon"] },
  { name: "Faridabad", state: HR },
  { name: "Panipat", state: HR },
  { name: "Ambala", state: HR },
  { name: "Karnal", state: HR },
  { name: "Hisar", state: HR },
  { name: "Rohtak", state: HR },
  { name: "Sonipat", state: HR },
  { name: "Panchkula", state: HR },
  { name: "Yamunanagar", state: HR },
  { name: "Bahadurgarh", state: HR },
  { name: "Rewari", state: HR },
  { name: "Manesar", state: HR },

  /* Himachal Pradesh */
  { name: "Shimla", state: HP },
  { name: "Dharamshala", state: HP },
  { name: "Solan", state: HP },
  { name: "Mandi", state: HP },
  { name: "Baddi", state: HP },

  /* Jharkhand */
  { name: "Ranchi", state: JH },
  { name: "Jamshedpur", state: JH, aka: ["Tatanagar"] },
  { name: "Dhanbad", state: JH },
  { name: "Bokaro", state: JH, aka: ["Bokaro Steel City"] },
  { name: "Hazaribagh", state: JH },
  { name: "Deoghar", state: JH },

  /* Karnataka */
  { name: "Bengaluru", state: KA, aka: ["Bangalore"] },
  { name: "Mysuru", state: KA, aka: ["Mysore"] },
  { name: "Mangaluru", state: KA, aka: ["Mangalore"] },
  { name: "Hubballi", state: KA, aka: ["Hubli"] },
  { name: "Dharwad", state: KA },
  { name: "Belagavi", state: KA, aka: ["Belgaum"] },
  { name: "Kalaburagi", state: KA, aka: ["Gulbarga"] },
  { name: "Davanagere", state: KA },
  { name: "Ballari", state: KA, aka: ["Bellary"] },
  { name: "Shivamogga", state: KA, aka: ["Shimoga"] },
  { name: "Tumakuru", state: KA, aka: ["Tumkur"] },
  { name: "Udupi", state: KA, aka: ["Manipal"] },
  { name: "Vijayapura", state: KA, aka: ["Bijapur"] },

  /* Kerala */
  { name: "Thiruvananthapuram", state: KL, aka: ["Trivandrum"] },
  { name: "Kochi", state: KL, aka: ["Cochin", "Ernakulam"] },
  { name: "Kozhikode", state: KL, aka: ["Calicut"] },
  { name: "Thrissur", state: KL, aka: ["Trichur"] },
  { name: "Kollam", state: KL, aka: ["Quilon"] },
  { name: "Kannur", state: KL, aka: ["Cannanore"] },
  { name: "Palakkad", state: KL, aka: ["Palghat"] },
  { name: "Alappuzha", state: KL, aka: ["Alleppey"] },
  { name: "Kottayam", state: KL },
  { name: "Malappuram", state: KL },

  /* Madhya Pradesh — home state, in more depth */
  { name: "Indore", state: MP },
  { name: "Bhopal", state: MP },
  { name: "Jabalpur", state: MP },
  { name: "Gwalior", state: MP },
  { name: "Ujjain", state: MP },
  { name: "Sagar", state: MP },
  { name: "Dewas", state: MP },
  { name: "Satna", state: MP },
  { name: "Ratlam", state: MP },
  { name: "Rewa", state: MP },
  { name: "Katni", state: MP },
  { name: "Singrauli", state: MP },
  { name: "Burhanpur", state: MP },
  { name: "Khandwa", state: MP },
  { name: "Khargone", state: MP },
  { name: "Chhindwara", state: MP },
  { name: "Mandsaur", state: MP },
  { name: "Neemuch", state: MP },
  { name: "Pithampur", state: MP },
  { name: "Dhar", state: MP },
  { name: "Vidisha", state: MP },
  { name: "Narmadapuram", state: MP, aka: ["Hoshangabad"] },
  { name: "Shivpuri", state: MP },
  { name: "Guna", state: MP },
  { name: "Morena", state: MP },
  { name: "Betul", state: MP },
  { name: "Seoni", state: MP },
  { name: "Balaghat", state: MP },
  { name: "Shahdol", state: MP },
  { name: "Damoh", state: MP },
  { name: "Chhatarpur", state: MP },

  /* Maharashtra */
  { name: "Mumbai", state: MH, aka: ["Bombay"] },
  { name: "Pune", state: MH, aka: ["Poona"] },
  { name: "Nagpur", state: MH },
  { name: "Thane", state: MH },
  { name: "Navi Mumbai", state: MH },
  { name: "Pimpri-Chinchwad", state: MH },
  { name: "Nashik", state: MH, aka: ["Nasik"] },
  { name: "Chhatrapati Sambhajinagar", state: MH, aka: ["Aurangabad"] },
  { name: "Solapur", state: MH },
  { name: "Kolhapur", state: MH },
  { name: "Amravati", state: MH },
  { name: "Nanded", state: MH },
  { name: "Sangli", state: MH },
  { name: "Jalgaon", state: MH },
  { name: "Akola", state: MH },
  { name: "Latur", state: MH },
  { name: "Ahilyanagar", state: MH, aka: ["Ahmednagar"] },
  { name: "Satara", state: MH },
  { name: "Kalyan", state: MH, aka: ["Dombivli"] },
  { name: "Vasai-Virar", state: MH },
  { name: "Bhiwandi", state: MH },
  { name: "Panvel", state: MH },
  { name: "Chandrapur", state: MH },
  { name: "Dhule", state: MH },
  { name: "Ratnagiri", state: MH },
  { name: "Wardha", state: MH },
  { name: "Baramati", state: MH },

  /* Odisha */
  { name: "Bhubaneswar", state: OD },
  { name: "Cuttack", state: OD },
  { name: "Rourkela", state: OD },
  { name: "Sambalpur", state: OD },
  { name: "Berhampur", state: OD, aka: ["Brahmapur"] },
  { name: "Puri", state: OD },
  { name: "Balasore", state: OD, aka: ["Baleshwar"] },

  /* Punjab */
  { name: "Ludhiana", state: PB },
  { name: "Amritsar", state: PB },
  { name: "Jalandhar", state: PB },
  { name: "Patiala", state: PB },
  { name: "Bathinda", state: PB },
  { name: "Mohali", state: PB, aka: ["SAS Nagar"] },
  { name: "Pathankot", state: PB },
  { name: "Hoshiarpur", state: PB },
  { name: "Moga", state: PB },
  { name: "Phagwara", state: PB },

  /* Rajasthan */
  { name: "Jaipur", state: RJ },
  { name: "Jodhpur", state: RJ },
  { name: "Udaipur", state: RJ },
  { name: "Kota", state: RJ },
  { name: "Ajmer", state: RJ },
  { name: "Bikaner", state: RJ },
  { name: "Alwar", state: RJ },
  { name: "Bhilwara", state: RJ },
  { name: "Sikar", state: RJ },
  { name: "Bhiwadi", state: RJ },
  { name: "Neemrana", state: RJ },
  { name: "Sri Ganganagar", state: RJ },
  { name: "Pali", state: RJ },
  { name: "Chittorgarh", state: RJ },

  /* Tamil Nadu */
  { name: "Chennai", state: TN, aka: ["Madras"] },
  { name: "Coimbatore", state: TN, aka: ["Kovai"] },
  { name: "Madurai", state: TN },
  { name: "Tiruchirappalli", state: TN, aka: ["Trichy"] },
  { name: "Salem", state: TN },
  { name: "Tiruppur", state: TN, aka: ["Tirupur"] },
  { name: "Erode", state: TN },
  { name: "Vellore", state: TN },
  { name: "Tirunelveli", state: TN },
  { name: "Thoothukudi", state: TN, aka: ["Tuticorin"] },
  { name: "Hosur", state: TN },
  { name: "Thanjavur", state: TN, aka: ["Tanjore"] },
  { name: "Dindigul", state: TN },
  { name: "Nagercoil", state: TN },
  { name: "Kanchipuram", state: TN },
  { name: "Karur", state: TN },
  { name: "Sivakasi", state: TN },

  /* Telangana */
  { name: "Hyderabad", state: TS },
  { name: "Secunderabad", state: TS },
  { name: "Warangal", state: TS },
  { name: "Karimnagar", state: TS },
  { name: "Nizamabad", state: TS },
  { name: "Khammam", state: TS },
  { name: "Mahabubnagar", state: TS },

  /* Uttar Pradesh */
  { name: "Lucknow", state: UP },
  { name: "Kanpur", state: UP },
  { name: "Noida", state: UP },
  { name: "Greater Noida", state: UP },
  { name: "Ghaziabad", state: UP },
  { name: "Agra", state: UP },
  { name: "Varanasi", state: UP, aka: ["Banaras", "Benares", "Kashi"] },
  { name: "Prayagraj", state: UP, aka: ["Allahabad"] },
  { name: "Meerut", state: UP },
  { name: "Bareilly", state: UP },
  { name: "Aligarh", state: UP },
  { name: "Moradabad", state: UP },
  { name: "Gorakhpur", state: UP },
  { name: "Saharanpur", state: UP },
  { name: "Jhansi", state: UP },
  { name: "Mathura", state: UP, aka: ["Vrindavan"] },
  { name: "Ayodhya", state: UP, aka: ["Faizabad"] },
  { name: "Firozabad", state: UP },
  { name: "Muzaffarnagar", state: UP },
  { name: "Shahjahanpur", state: UP },
  { name: "Rampur", state: UP },

  /* Uttarakhand */
  { name: "Dehradun", state: UK },
  { name: "Haridwar", state: UK },
  { name: "Roorkee", state: UK },
  { name: "Haldwani", state: UK },
  { name: "Rudrapur", state: UK },
  { name: "Rishikesh", state: UK },
  { name: "Nainital", state: UK },
  { name: "Kashipur", state: UK },

  /* West Bengal */
  { name: "Kolkata", state: WB, aka: ["Calcutta"] },
  { name: "Howrah", state: WB },
  { name: "Durgapur", state: WB },
  { name: "Asansol", state: WB },
  { name: "Siliguri", state: WB },
  { name: "Kharagpur", state: WB },
  { name: "Haldia", state: WB },
  { name: "Bardhaman", state: WB, aka: ["Burdwan"] },
  { name: "Malda", state: WB },
];

/** "Indore, Madhya Pradesh" — or just "Delhi" where the city is its own state. */
export const cityLabel = (c: IndianCity) => (c.name === c.state ? c.name : `${c.name}, ${c.state}`);

const LABELS = new Set(INDIAN_CITIES.map(cityLabel));

/** True only for a label from the list, exactly as `cityLabel` writes it. */
export const isKnownCityLabel = (value: string) => LABELS.has(value);

const fold = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "");

/**
 * Best matches first: a name or everyday name that starts with what was
 * typed, then one containing it, then a state that starts with it — so
 * "ban" puts Bengaluru (Bangalore) above Varanasi (Banaras) above every
 * city in a state beginning "Ban…", and "madhya" lists Madhya Pradesh.
 */
export function searchCities(query: string, limit = 8): IndianCity[] {
  const q = fold(query);
  if (!q) return [];

  const scored: { city: IndianCity; score: number }[] = [];
  for (const city of INDIAN_CITIES) {
    const names = [city.name, ...(city.aka ?? [])].map(fold);
    let score = -1;
    if (names[0].startsWith(q)) score = 0;
    else if (names.some((n) => n.startsWith(q))) score = 1;
    else if (names.some((n) => n.includes(q))) score = 2;
    else if (fold(city.state).startsWith(q)) score = 3;
    if (score >= 0) scored.push({ city, score });
  }

  return scored
    .sort((a, b) => a.score - b.score || a.city.name.localeCompare(b.city.name))
    .slice(0, limit)
    .map((s) => s.city);
}

/**
 * The single city a typed value clearly means — "indore", "Bangalore",
 * "Indore, Madhya Pradesh" — or null. Used when someone types a full name
 * and moves on without tapping the suggestion.
 */
export function resolveCity(typed: string): IndianCity | null {
  const q = fold(typed);
  if (!q) return null;
  const exact = INDIAN_CITIES.filter(
    (c) => fold(cityLabel(c)) === q || [c.name, ...(c.aka ?? [])].some((n) => fold(n) === q),
  );
  return exact.length === 1 ? exact[0] : null;
}
