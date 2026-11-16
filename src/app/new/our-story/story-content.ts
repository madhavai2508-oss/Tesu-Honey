/**
 * OUR STORY: every word and photo of /our-story.
 *
 * Source: the team handoff (`DIHAT_Our_Story_Team_Handoff`, 14 Nov 2026), word for word. Nothing
 * here is invented. The handoff's own editorial checks still stand, and are why some things are
 * deliberately soft:
 *
 *  - "Around 2019" is approximate. Confirm the trademark record before writing an exact date.
 *  - No year is given for the return to the village, the company formation, the first hives or the
 *    commercial launch, so none is shown.
 *  - 2004 and 2019 (Hukumchand Patidar) are the organic-farming start and the Padma Shri year.
 *
 * Photos: the four partner portraits and Hukumchand Patidar's photo come from the owner's own
 *  `about-us-page-extract` folder (files named jagdish / inderraj / sunil / parmeshwar / hukumchand),
 *  cropped to 4:5 in `public/images/story/`. The handoff asks for Hukumchand's photo to be rights-cleared:
 *  set `inspiration.photo` to undefined to make that section one column again.
 *  Still to come: the QR close-up + matching scan screenshot (`trace.photos`).
 */

export const hero = {
  image: "/images/story/apiary-hero.webp",
  imageAlt: "Bee boxes in a DIHAT apiary",
  eyebrow: "Our story · Rooted in Rural India",
  title: "Every Drop Has a Story.",
  intro:
    "Ours began with a return to the village. It grew through the work of four people who saw what rural India could bring to the world, one jar of honey at a time.",
  facts: [
    { value: "2,000+", label: "Bee boxes" },
    { value: "Four", label: "Honey varieties" },
    { value: "Cap-top QR", label: "Batch traceability" },
  ],
};

export const chapters = [
  { id: "the-beginning", label: "The beginnings" },
  { id: "founding-team", label: "The four partners" },
  { id: "our-inspiration", label: "Our inspiration" },
  { id: "the-method", label: "Hive to home" },
  { id: "trace-your-batch", label: "Trace your batch" },
];

export const beginning = {
  id: "the-beginning",
  eyebrow: "The beginning",
  title: "Jagdish Came Back to Build Where He Grew Up.",
  paragraphs: [
    "After completing his MCA, Jagdish Patidar returned to his village. He wanted to build an agricultural brand from the place he knew best. He had studied technology, and he wanted to put that experience to work in agriculture.",
    "He gave the idea a name: DIHAT. In Hindi, dehat means the countryside. For Jagdish, the word belonged on the front of the jar. It told people where the idea came from and whose work they were buying into.",
  ],
  // The handoff labels this "A DIHAT apiary today" until an approved photo of Jagdish exists.
  image: "/images/story/apiary-hero.webp",
  imageAlt: "A DIHAT apiary today",
  caption: "A DIHAT apiary today",
};

export const timeline = {
  eyebrow: "The DIHAT journey",
  title: "How the Idea Became DIHAT.",
  steps: [
    {
      when: "After completing his MCA",
      title: "Jagdish returns to his village.",
      text: "He begins working on the idea of an agricultural brand with roots in the village.",
    },
    {
      when: "Around 2019",
      title: "The DIHAT name is registered.",
      text: "Jagdish registers the brand name. That gives the idea an identity before it grows into the honey business you see today.",
    },
    {
      when: "The partnership takes shape",
      title: "Four people bring different skills to the business.",
      text: "Indraraj brings years of practical beekeeping. Sunil Rawat brings business leadership and a view of how DIHAT could grow. Parmeshwar Patidar brings technology and an understanding of how to build systems around farm work. Together with Jagdish, they develop DIHAT under Nectabee Farms LLP.",
    },
    {
      when: "Today",
      title: "The story is on the jar.",
      text: "DIHAT’s beekeeping operation spans 2,000+ bee boxes. When you open a jar, you can scan the QR on top of the cap to see what is recorded about that batch, including its floral origin.",
    },
  ],
};

export const partners = {
  id: "founding-team",
  eyebrow: "The founding partners",
  title: "Four Dreams. One DIHAT.",
  intro: "The idea began with Jagdish. Building DIHAT took four people, each bringing experience the others could build on.",
  people: [
    {
      name: "Jagdish Patidar",
      initials: "JP",
      photo: "/images/story/jagdish.webp" as string | undefined,
      text: "Originated the DIHAT idea and registered the brand. After his MCA, he chose to build it from his village, where the idea had begun.",
    },
    {
      name: "Indraraj",
      initials: "IR",
      photo: "/images/story/indraraj.webp" as string | undefined,
      text: "Brought years of beekeeping experience to DIHAT and helped build its apiary operations. His work connects the brand to the daily decisions that shape a harvest.",
    },
    {
      name: "Sunil Rawat",
      initials: "SR",
      photo: "/images/story/sunil.webp" as string | undefined,
      text: "Brought experience building an IT business and the ambition to take an agriculture-rooted brand from rural India to international markets.",
    },
    {
      name: "Parmeshwar Patidar",
      initials: "PP",
      photo: "/images/story/parmeshwar.webp" as string | undefined,
      text: "Brings a farming-family perspective and experience building technology businesses. At DIHAT, he connects those two worlds through systems that help make each batch traceable.",
    },
  ],
};

export const inspiration = {
  id: "our-inspiration",
  eyebrow: "Our inspiration",
  title: "The Farmer Whose Example Stayed With Us.",
  paragraphs: [
    "In 2004, in Manpura, Rajasthan, Shri Hukumchand Patidar began his journey in organic farming. He kept at it through difficult early seasons. In 2019, he received the Padma Shri for his contribution to organic farming.",
    "What stayed with us was the work that came before the recognition. Farming asks you to pay attention to the soil, watch what changes from one season to the next, and give those decisions time. That example shapes the way we think about DIHAT, from the land our bees forage on to the care we take with each harvest.",
  ],
  caption: "Shri Hukumchand Patidar · Padma Shri, 2019",
  photo: "/images/about/team/hukumchand.webp" as string | undefined,
  linkLabel: "Read his full story",
  linkHref: "/our-inspiration",
};

export const method = {
  id: "the-method",
  eyebrow: "The method",
  title: "From Our Hives to Your Home.",
  intro:
    "The founding story shows up in the way we work. Indraraj’s world is the apiary. From there, the honey passes through harvest, filtration and packing before we can put a jar in your hands.",
  steps: [
    { title: "The apiary", image: "/images/story/parmeshwar-apiary.webp", text: "Our beekeepers tend colonies where bees can forage among seasonal blooms." },
    { title: "The harvest", image: "/images/story/harvest.webp", text: "Beekeepers lift the frames and collect honey when it is ready." },
    { title: "The processing", image: "/images/story/processing.webp", text: "We filter the honey to remove bits of wax and prepare each batch for bottling." },
    { title: "The packing", image: "/images/story/packing.webp", text: "We fill glass jars, seal and label them, and pack them for the journey to your home." },
  ],
};

export const principles = {
  eyebrow: "What we hold to",
  title: "Our Three Principles.",
  items: [
    { title: "Know the source.", text: "Keeping our own apiaries lets us stay close to the colonies, the flowering season and the people who look after them." },
    { title: "Respect the bloom.", text: "The flowers bees visit help shape the colour, aroma and flavour you find in the jar." },
    { title: "Care for the colony.", text: "Healthy colonies and flowering land are where good beekeeping begins. We harvest with that in mind." },
  ],
};

export const trace = {
  id: "trace-your-batch",
  eyebrow: "Batch traceability",
  title: "Every Batch Has an Identity.",
  intro: "The QR on the top of your DIHAT jar cap opens the record for that batch.",
  steps: [
    "Find the QR on top of your jar cap.",
    "Point your phone camera at the code and open the link.",
    "See the recorded floral source, batch identity and journey.",
  ],
  photos: [] as { src: string; alt: string }[],
};

export const collection = {
  eyebrow: "The collection",
  title: "Different Flowers. Different Stories.",
  intro: "Start with the flowers. Each honey has a character of its own.",
  honeys: [
    { name: "Tulsi", note: "Distinctive herbal notes.", image: "/images/story/tulsi.webp", href: "/honey/tulsi" },
    { name: "Acacia", note: "Light and delicate.", image: "/images/story/acacia.webp", href: "/honey/acacia" },
    { name: "Berseem", note: "Gentle floral sweetness.", image: "/images/story/barseem.webp", href: "/honey/barseem" },
    { name: "Multiflora", note: "A layered floral character.", image: "/images/story/multifloral.webp", href: "/honey/multifloral" },
  ],
};

export const closing = {
  title: "Taste the Honey. Trace the Journey.",
  text: "Find a flavour you’ll look forward to opening. Scan the cap when your jar arrives.",
  primary: { label: "Explore our honeys", href: "/#our-honeys" },
  secondary: { label: "Gifting", href: "/gifting" },
};
