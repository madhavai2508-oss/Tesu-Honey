/**
 * ─────────────────────────────────────────────────────────────
 *  ABOUT — Hukumchand Patidar (the farm behind Dihat)
 * ─────────────────────────────────────────────────────────────
 *  The words and photos are the owner's own About page, section for
 *  section, from their `about-us-page-extract` folder (content.md,
 *  awards-data.json, team-data.json, images). Only the look is Dihat's.
 *  Photos live in `public/images/about/`.
 *
 *  Two things in the source text are kept exactly as given but are worth a
 *  second look by the owner before this goes live:
 *    - "400 million tonnes" of vermicompost (method + principle 02);
 *    - the name is spelt "Hukumchand" in the headings and "Hukamchand" in
 *      the award recipients.
 * ─────────────────────────────────────────────────────────────
 */

export type Figure = { to?: number; prefix?: string; suffix?: string; text?: string };

export const hero = {
  /** The hero photo of the owner's own About page (from their PDF export). */
  image: "/images/about/hero.webp" as string,
  imageAlt: "Rows of wooden bee boxes in a wildflower meadow at sunrise",
  place: "Manpura Village · Jhalawar · Rajasthan",
  first: "Hukumchand",
  last: "Patidar",
  badges: ["Padma Shri 2019", "ICAR Curriculum Committee", "Exports to 28 Nations"],
  quote:
    "Maine neki kiya aur dariya mein daal diya — I did a good deed and kept it to myself. The Padma Shri came as a pleasant surprise.",
};

export const stats: { fig: Figure; unit: string; note: string }[] = [
  { fig: { to: 40 }, unit: "Acres", note: "Fully organic farm" },
  { fig: { to: 28, suffix: "+" }, unit: "Nations", note: "Export destinations" },
  { fig: { to: 4000, suffix: "+" }, unit: "Farmers", note: "Adopted his model" },
  { fig: { prefix: "₹", to: 50, suffix: "L" }, unit: "/ Year", note: "Annual farm income" },
];

export const story = {
  image: "/images/about/awards/padma-shri.webp" as string | null,
  /** Where the tall crop is centred (the photo is wide; he stands left of centre). */
  focus: "34% 40%",
  imageAlt: "Hukumchand Patidar receiving the Padma Shri from President Ram Nath Kovind",
  tags: ["Padma Shri 2019", "20+ Years Organic"],
  eyebrow: "His story",
  title: "A Class 10 dropout who took on the chemical farming world — and won",
  paragraphs: [
    "Hukumchand Patidar grew up farming in Manpura village, Jhalawar, Rajasthan. He dropped out after Class 10 — not by choice, but by circumstance. The farm had to come first. For years he farmed conventionally, like everyone around him, watching the soil tire and the debt grow.",
    "In 2004, he made the decision that would define his life. He converted his 40-acre farm on the Ujjar river to fully organic. His neighbours thought he had lost his mind. In year one, his yield dropped 40%. His family begged him to stop. He did not stop.",
    "By 2007 the farm was profitable. By 2012 Aamir Khan’s Satyamev Jayate featured him as a national example of what one stubborn farmer could accomplish. Today his farm exports fenugreek to Germany, coriander powder to Japan, and garlic to Switzerland — to 28 countries in total — earning Rs 40–50 lakhs annually at a 40% premium over market price.",
    "In 2019, President Ram Nath Kovind presented him with the Padma Shri — India’s fourth-highest civilian honour. His village of Manpura distributed sweets to every household.",
  ],
};

export const pull = {
  quote:
    "Maine neki kiya aur dariya mein daal diya — I did a good deed and kept it to myself. The Padma Shri came as a pleasant surprise.",
  by: "Hukumchand Patidar · Padma Shri 2019",
};

export const method = {
  eyebrow: "The method",
  title: "How one man turned 40 acres into a global farm",
  paragraphs: [
    "His farm is divided into three working sections. The first produces green manure — forty varieties of fallen leaves collected and returned to the soil. The second ferments jeevamrut: cow dung, cow urine, jaggery, turmeric, milk, ghee and gram flour — a living microbial tonic that he applies like medicine to his land.",
    "The third section runs vermicompost beds that produce 400 million tonnes of organic fertiliser annually. Crop stubble is never burned — it is mulched back into the soil to prevent erosion and conserve moisture. Nothing leaves the farm as waste.",
    "His crops — coriander, fenugreek, garlic, gram, wheat, onion, orange — now yield 120% more than when he farmed chemically. His wheat needs 50% less water. He holds three international organic certifications: India’s NPOP, the US NOP, and a technical standard that opens markets in the EU, Japan, Australia and Korea.",
    "In 2022, the Indian Council of Agricultural Research made him the only non-academic member of a 14-person national committee to write organic farming curriculum from Class XI to PhD level. A Class 10 dropout, writing the syllabus for agricultural universities.",
  ],
  figures: [
    { fig: { to: 120, suffix: "%" }, label: "Crop yield increase", note: "vs. conventional farming baseline" },
    { fig: { to: 50, suffix: "% less" }, label: "Water reduction", note: "used for wheat cultivation" },
    { fig: { to: 28, suffix: " Nations" }, label: "Export countries", note: "Germany, Japan, Switzerland & more" },
    { fig: { text: "₹40–50 Lakhs" }, label: "Annual farm income", note: "at 40% premium over market price" },
    { fig: { to: 4000, suffix: "+" }, label: "Farmers trained", note: "across 22 villages in Jhalawar" },
    { fig: { to: 125, suffix: " Farmers" }, label: "Producer group", note: "co-founded in Jhalawar district" },
  ] as { fig: Figure; label: string; note: string }[],
};

export const principles = {
  eyebrow: "His three principles",
  title: "The farming philosophy behind everything NectaBee stands for",
  items: [
    {
      n: "01",
      title: "Jeevamrut — The Living Soil",
      copy: "He feeds his land with jeevamrut — a fermented blend of cow dung, cow urine, jaggery, turmeric and gram flour. No chemical inputs. The soil feeds itself, season after season.",
    },
    {
      n: "02",
      title: "Zero Waste. Zero Burn.",
      copy: "Crop stubble is never burned. Forty varieties of fallen leaves are collected for mulch. Earthworms convert waste into 400 million tonnes of vermicompost annually. Nothing leaves the farm as waste.",
    },
    {
      n: "03",
      title: "Farmer Sovereignty",
      copy: "He built a producer group of 125 farmers, a food processing unit, and direct export channels to 28 nations — removing every middleman between the field and the world.",
    },
  ],
};

export const journey = {
  eyebrow: "The journey",
  title: "Twenty years of quietly changing things",
  entries: [
    {
      year: "2004",
      copy: "Converted his 40-acre farm on the Ujjar river in Manpura, Jhalawar to fully organic — against the advice of every neighbour. Suffered a 40% yield drop in year one and refused to quit.",
    },
    {
      year: "2007",
      copy: "The farm turned profitable. His family, once in debt, became debt-free. Neighbours who had mocked him began asking for guidance.",
    },
    {
      year: "2012",
      copy: "Featured on Aamir Khan’s Satyamev Jayate — brought to national attention as a model of what one farmer, determined and stubborn, could build against the grain.",
    },
    {
      year: "2015",
      copy: "Established a food processing unit with Rs 45 lakh investment. Began direct international exports — fenugreek to Germany, coriander to Japan, garlic to Switzerland.",
    },
    {
      year: "2019",
      copy: "Awarded the Padma Shri by President Ram Nath Kovind at Rashtrapati Bhavan — India’s fourth-highest civilian honour. Category: Agriculture. He called it ‘a pleasant surprise.’",
    },
    {
      year: "2022",
      copy: "Appointed as the only non-academic member of a 14-person ICAR national committee to write organic farming curriculum from Class XI to PhD level across Indian agricultural universities.",
    },
  ],
};

export type AwardCategory = "government" | "agricultural" | "state" | "community";

export type Award = {
  year: string;
  title: string;
  by: string;
  copy: string;
  recipient: string;
  category: AwardCategory;
  image: string | null;
};

export const awardCategories: { id: AwardCategory; label: string }[] = [
  { id: "government", label: "Government" },
  { id: "agricultural", label: "Agricultural" },
  { id: "state", label: "State" },
  { id: "community", label: "Community" },
];

const A = "/images/about/awards/";

export const awards: { eyebrow: string; title: string; sub: string; items: Award[] } = {
  eyebrow: "Awards & recognition",
  title: "Honours that speak for themselves",
  sub: "Filter by category · Click any card to read the full story",
  items: [
    {
      year: "2019",
      title: "Padma Shri",
      by: "Government of India",
      copy: "India’s fourth-highest civilian honour, awarded for distinguished service in organic farming and sustainable agriculture — recognising decades of grassroots leadership in transforming rural farm communities.",
      recipient: "Hukamchand Patidar",
      category: "government",
      image: A + "padma-shri.webp",
    },
    {
      year: "2018",
      title: "Bharat Krishi Purashkar",
      by: "Ministry of Agriculture, Govt. of India",
      copy: "National recognition for exceptional contribution to agricultural innovation and farmer welfare.",
      recipient: "Hukamchand Patidar",
      category: "government",
      image: A + "bharat-krishi-purashkar.webp",
    },
    {
      year: "2018",
      title: "National Award in Agriculture",
      by: "Ministry of Agriculture",
      copy: "Awarded for outstanding contributions to modernising agricultural practices across central India.",
      recipient: "Om Prakash Patidar",
      category: "government",
      image: A + "national-award-in-agriculture.webp",
    },
    {
      year: "2017",
      title: "National Organic Farming Excellence",
      by: "Indian Council of Agricultural Research (ICAR)",
      copy: "ICAR’s highest recognition for pioneering work in organic farming and scientific beekeeping.",
      recipient: "Hukamchand Patidar",
      category: "agricultural",
      image: A + "national-organic-farming-excellence.webp",
    },
    {
      year: "2015",
      title: "Krishi Pandit Samman",
      by: "Madhya Pradesh State Government",
      copy: "Highest agricultural honour from the Government of Madhya Pradesh for sustainable farming leadership.",
      recipient: "Hukamchand Patidar",
      category: "state",
      image: A + "krishi-pandit-samman.webp",
    },
    {
      year: "2017",
      title: "Rajasthan State Recognition",
      by: "Government of Rajasthan",
      copy: "Formal recognition for outstanding contribution to organic farming across the region.",
      recipient: "Hukamchand Patidar",
      category: "state",
      image: A + "rajasthan-state-recognition.webp",
    },
    {
      year: "2016",
      title: "State Best Farmer Award",
      by: "Government of Rajasthan",
      copy: "State-level recognition for innovative farming and community leadership in rural Rajasthan.",
      recipient: "Om Prakash Patidar",
      category: "state",
      image: A + "state-best-farmer-award.webp",
    },
    {
      year: "2020",
      title: "Scientific Beekeeping Champion",
      by: "National Bee Board, India",
      copy: "Awarded for training over 10,000 farmers in scientific beekeeping methodology.",
      recipient: "Inderraj Patidar",
      category: "agricultural",
      image: A + "scientific-beekeeping-champion.webp",
    },
    {
      year: "2020",
      title: "NABARD Agricultural Innovation",
      by: "National Bank for Agriculture & Rural Development",
      copy: "Recognised for building sustainable agri-entrepreneurship models in rural communities.",
      recipient: "Hukamchand Patidar",
      category: "community",
      image: A + "nabard-agricultural-innovation.webp",
    },
    {
      year: "2021",
      title: "Rural Innovation Leader",
      by: "Confederation of Indian Industry (CII)",
      copy: "CII recognition for NectaBee’s scalable approach to rural livelihood improvement.",
      recipient: "Collective Team",
      category: "community",
      image: A + "rural-innovation-leader.webp",
    },
    {
      year: "2016",
      title: "Rajasthan Paryavaran Gaurav Samman",
      by: "Government of Rajasthan",
      copy: "Awarded for outstanding contribution to environmental sustainability and nature-aligned farming.",
      recipient: "Hukamchand Patidar",
      category: "state",
      image: A + "rajasthan-paryavaran-gaurav-samman.webp",
    },
  ],
};

export type Member = {
  name: string;
  role: string;
  bio: string;
  tags: string[];
  image: string | null;
  /** CSS object-position for the portrait crop. */
  focus?: string;
};

const T = "/images/about/team/";

export const team: { eyebrow: string; title: string; members: Member[] } = {
  eyebrow: "The core team",
  title: "The people who make it real",
  members: [
    {
      name: "Hukumchand Patidar",
      role: "Padma Shri Awardee · Organic Farming Pioneer",
      bio: "From Manpura village in Jhalawar, Rajasthan, Hukumchand Patidar dropped out after Class 10 and began farming. In 2004 he converted his 40-acre farm on the Ujjar river to fully organic — suffering a 40% yield drop in year one, yet refusing to quit. Today his farm exports to 28+ countries including Germany, Japan, Switzerland and Australia, earns Rs 40–50 lakhs annually, and was recognised with the Padma Shri in 2019 for services to agriculture.",
      tags: [
        "Padma Shri 2019",
        "Exports to 28+ Nations",
        "ICAR Curriculum Committee",
        "Satyamev Jayate (2012)",
        "125-Farmer Producer Group",
        "22 Villages Adopted His Model",
      ],
      image: T + "hukumchand.webp",
      focus: "52% 30%",
    },
    {
      name: "Om Prakash Patidar",
      role: "National Awardee",
      bio: "Shri Om Prakash Patidar has been recognized with a National Award for his transformative work in modern agriculture. His expertise in integrating traditional farming wisdom with contemporary techniques has been instrumental in building NectaBee’s migration-based beekeeping system. He ensures that every operational decision honors both productivity and ecological balance.",
      tags: [
        "National Award in Agriculture",
        "Modernized Farming Techniques",
        "Bridge Between Traditional and Modern Practices",
      ],
      image: T + "om-prakash.webp",
      focus: "50% 22%",
    },
    {
      name: "Inderraj Patidar",
      role: "Honey Expert",
      bio: "With over two decades dedicated to the science and art of beekeeping, Inderraj Patidar has trained more than 10,000 farmers across India in scientific beekeeping methods. His deep knowledge of bee behavior, seasonal migration patterns, and quality extraction techniques ensures that every jar of NectaBee honey meets the highest standards of purity and flavor.",
      tags: ["20+ Years Beekeeping Expertise", "Trained 10,000+ Farmers", "Scientific Beekeeping Methodology"],
      image: T + "inderraj.webp",
      focus: "50% 30%",
    },
    {
      name: "Jagdish Patidar",
      role: "Apiary Operations",
      bio: "Jagdish Patidar oversees the day-to-day operations of NectaBee’s apiaries, managing the complex logistics of migration-based beekeeping across multiple states. His hands-on approach to hive management and his innovations in field operations have made NectaBee’s 2,000+ bee box network one of the most efficiently managed in the country.",
      tags: ["Manages 2,000+ Bee Boxes", "Multi-State Migration Operations", "Field Innovation Leader"],
      image: T + "jagdish.webp",
      focus: "50% 30%",
    },
  ],
};

export const closing =
  "NectaBee is not built on marketing. It is built on four decades of earned trust, a Padma Shri, and a stubborn belief that honest food is the highest form of respect for those who eat it.";
