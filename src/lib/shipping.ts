/**
 * Shipping by jar count — display helpers only.
 *
 * The ladder itself lives on the server (`shipping.slabs` in Admin → Settings)
 * and arrives with the cart and the checkout config. Nothing here decides a
 * price; it only words the ladder and builds the quotation link.
 */
export type ShippingSlab = { upToJars: number; charge: number };

/** "1–2 jars", "3 jars", "4–5 jars" — each slab starts where the last one ended. */
export function slabRows(slabs: ShippingSlab[]): { jars: string; charge: number }[] {
  return slabs.map((slab, i) => {
    const from = i === 0 ? 1 : slabs[i - 1].upToJars + 1;
    const jars =
      from === slab.upToJars
        ? `${from} ${from === 1 ? "jar" : "jars"}`
        : `${from}–${slab.upToJars} jars`;
    return { jars, charge: slab.charge };
  });
}

/** Number the quotation chat opens on — same one the gifting page uses. */
const WHATSAPP = process.env.NEXT_PUBLIC_GIFTING_WHATSAPP || "919232830133";

export function quotationLink(jars: number): string {
  const text = `Hi Dihat, I would like a quotation for an order of ${jars} jars.`;
  return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
}
