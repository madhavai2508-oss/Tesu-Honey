"use client";

import { useId } from "react";

import { formChrome, step1 } from "../../form-content";
import { FieldError, arrowTo } from "./choice-utils";

/**
 * How many gifts — a scale instead of a grid of tiles.
 *
 * Five bands sit on a line that fills as the answer grows, with the chosen
 * band read out large above it, and "Not decided yet" off to the side. The
 * semantics have not changed: it is still one radiogroup, the answer is still
 * the band's id, and the arrow keys still step through the bands.
 */
export function QuantityScale({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (id: string) => void;
  error?: string;
}) {
  const labelId = useId();
  const errId = useId();

  const options = step1.quantity.options;
  const bands = options.filter((o) => o.id !== "undecided");
  const undecided = options.find((o) => o.id === "undecided")!;
  const at = bands.findIndex((o) => o.id === value);
  const fill = at < 0 ? 0 : at / (bands.length - 1);

  return (
    <div className="dg-field gs-qty" data-field="quantity">
      <p id={labelId} className="dg-field__label">
        {step1.quantity.label}
      </p>

      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={error ? errId : undefined}
        aria-required="true"
        className="gs-qty__group"
      >
        {/* The answer, large. Keyed so it changes with a short roll. */}
        <div className="gs-qty__readout" aria-hidden>
          <output key={value || "none"} className="gs-qty__num">
            {value === "undecided" ? "?" : at >= 0 ? bands[at].label : "—"}
          </output>
          <span className="gs-qty__unit">{value === "undecided" ? undecided.label : formChrome.gifts}</span>
        </div>

        <div className="gs-scale" style={{ "--fill": fill } as React.CSSProperties}>
          <span className="gs-scale__line" aria-hidden>
            <span />
          </span>
          {bands.map((option, i) => {
            const checked = value === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={checked}
                tabIndex={checked || (!value && i === 0) ? 0 : -1}
                className="gs-scale__node"
                onClick={() => onChange(option.id)}
                onKeyDown={(e) => arrowTo(e, i, options, onChange)}
              >
                <span className="gs-scale__dot" />
                <span className="gs-scale__label">{option.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          role="radio"
          aria-checked={value === undecided.id}
          tabIndex={value === undecided.id ? 0 : -1}
          className="gs-chip"
          onClick={() => onChange(undecided.id)}
          onKeyDown={(e) => arrowTo(e, bands.length, options, onChange)}
        >
          {undecided.label}
        </button>
      </div>

      <FieldError id={errId} message={error} />
    </div>
  );
}
