/**
 * Chaar chhote daave — boxed cards nahi (mock isi tarah karta hai,
 * humein alag chahiye), sirf thin vertical hairlines se bante hain.
 * Bottle label ke asli daave — `content/site.ts` ke `story.facts` se
 * milte-julte, nayi baatein nahi jodi.
 */
const FACTS = ["100% Natural", "No Added Sugar", "Unfiltered", "Sustainably Sourced"];

export function ValueStrip() {
  return (
    <section style={{ padding: "var(--dn-space-section-sm) var(--dn-page-pad) 0" }}>
      <div
        className="mx-auto grid grid-cols-2 border-t md:grid-cols-4"
        style={{ maxWidth: "var(--dn-page-max)", borderColor: "var(--dn-ink-faint)" }}
      >
        {FACTS.map((fact) => (
          <p
            key={fact}
            className="border-b py-6 text-center text-sm md:border-b-0 md:border-r md:last:border-r-0"
            style={{
              fontFamily: "var(--dn-font-body)",
              borderColor: "var(--dn-ink-faint)",
              opacity: 0.85,
            }}
          >
            {fact}
          </p>
        ))}
      </div>
    </section>
  );
}
