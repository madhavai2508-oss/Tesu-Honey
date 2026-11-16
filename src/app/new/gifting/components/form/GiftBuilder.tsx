"use client";

import Image from "next/image";
import { Check, Sparkles } from "lucide-react";
import { useId } from "react";

import { giftStep } from "../../form-content";
import { HONEYS, giftTypeById } from "../../gift-types";
import { honeys as shopHoneys } from "../../../honeys";
import { FieldError } from "./choice-utils";

/**
 * Step 1 — build the gift box.
 *
 * The four honeys are cards with their own jar and flower. Tapping one puts
 * it in the box (and the box beside the form fills as you tap); tapping it
 * again takes it out. What is stored is unchanged: the shop's bundle key —
 * the chosen honeys' slugs sorted and hyphen-joined — which is exactly the id
 * the fifteen fixed gift types always had, so a Duo of Tulsi and Acacia is
 * still "acacia-tulsi". One jar is a Single Gift, two a Duo, three a Trio,
 * all four the Complete Collection.
 *
 * Each card is a checkbox: pressed or not, announced as such, reachable by
 * Tab and toggled by Space.
 */
export function GiftBuilder({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (id: string) => void;
  error?: string;
}) {
  const labelId = useId();
  const hintId = useId();
  const errId = useId();

  const selected = new Set(value ? value.split("-") : []);
  const commit = (slugs: string[]) => onChange([...slugs].sort().join("-"));
  const toggle = (slug: string) => {
    const next = new Set(selected);
    if (next.has(slug)) next.delete(slug);
    else next.add(slug);
    commit([...next]);
  };

  const all = selected.size === HONEYS.length;
  const gift = giftTypeById(value);

  return (
    <div className="dg-field gs-builder" data-field="giftType">
      <p id={labelId} className="dg-field__label">
        {giftStep.tapLabel}
      </p>
      <p id={hintId} className="dg-field__note">
        {giftStep.hint}
      </p>

      <div
        role="group"
        aria-labelledby={labelId}
        aria-describedby={[hintId, error ? errId : ""].join(" ").trim()}
        className="gs-honeys"
      >
        {HONEYS.map((honey, i) => {
          const on = selected.has(honey.slug);
          const shop = shopHoneys.find((h) => h.slug === honey.slug);
          return (
            <button
              key={honey.slug}
              type="button"
              role="checkbox"
              aria-checked={on}
              className="gs-honey"
              style={{ "--tone": honey.tone, "--i": i } as React.CSSProperties}
              onClick={() => toggle(honey.slug)}
            >
              <span className="gs-honey__art" aria-hidden>
                <Image
                  className="gs-honey__flower"
                  src={`/images/art/flowers/${honey.slug}.webp`}
                  alt=""
                  width={240}
                  height={400}
                  sizes="90px"
                />
                <Image
                  className="gs-honey__jar"
                  src={`/images/products/transparent/${honey.slug}-400g-bottle.webp`}
                  alt=""
                  width={332}
                  height={376}
                  sizes="120px"
                />
              </span>
              <span className="gs-honey__name">{honey.name}</span>
              {shop && <span className="gs-honey__note">{shop.description.join(" ")}</span>}
              <span className="gs-honey__tick" aria-hidden>
                <Check size={13} strokeWidth={3} />
              </span>
            </button>
          );
        })}
      </div>

      <div className="gs-builder__foot">
        <button
          type="button"
          role="checkbox"
          aria-checked={all}
          className={`gs-all${all ? " is-on" : ""}`}
          onClick={() => commit(all ? [] : HONEYS.map((h) => h.slug))}
        >
          <Sparkles size={15} strokeWidth={1.8} aria-hidden />
          {giftStep.allFour}
        </button>

        {/* The box in words, as it changes: "Duo Gift · Tulsi + Acacia" */}
        <p className="gs-builder__now" aria-live="polite">
          {gift ? gift.label : giftStep.empty}
        </p>
      </div>

      <FieldError id={errId} message={error} />
    </div>
  );
}
