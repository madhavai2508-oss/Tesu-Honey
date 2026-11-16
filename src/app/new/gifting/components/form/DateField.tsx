"use client";

import { useState } from "react";
import { Check } from "lucide-react";

import { formChrome, step1 } from "../../form-content";
import { FieldError } from "./choice-utils";
import { todayLocal } from "./form-summary";

/** yyyy-mm-dd, `days` after the given yyyy-mm-dd, on the visitor's own calendar. */
function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const next = new Date(y, m - 1, d + days);
  const mm = String(next.getMonth() + 1).padStart(2, "0");
  const dd = String(next.getDate()).padStart(2, "0");
  return `${next.getFullYear()}-${mm}-${dd}`;
}

const short = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date(y, m - 1, d));
};

/**
 * When should the gifts arrive.
 *
 * Three quick picks (two weeks, a month, two months from today) fill in the
 * date in one tap; the date field is still there for an exact day, and "Not
 * decided yet" still switches the date off. Nothing about the stored answer
 * has changed: a yyyy-mm-dd date, or the undecided flag.
 */
export function DateField({
  id,
  value,
  undecided,
  min,
  error,
  errId,
  onDate,
  onUndecided,
}: {
  id: string;
  value: string;
  undecided: boolean;
  min: string;
  error?: string;
  errId: string;
  onDate: (iso: string) => void;
  onUndecided: () => void;
}) {
  // Quick picks are measured from the day the pop-up was opened
  const [today] = useState(todayLocal);
  const picks = formChrome.quickDates.map((p) => {
    const iso = addDays(today, p.days);
    return { ...p, iso };
  });

  return (
    <div className="dg-field gs-date" data-field="date">
      <label className="dg-field__label" htmlFor={id}>
        {step1.date.label}
      </label>

      <div className="gs-picks" role="group" aria-label="Quick dates">
        {picks.map((pick, i) => {
          const on = !undecided && value === pick.iso;
          return (
            <button
              key={pick.days}
              type="button"
              aria-pressed={on}
              className="gs-pick"
              style={{ "--i": i } as React.CSSProperties}
              onClick={() => onDate(pick.iso)}
            >
              <span className="gs-pick__label">{pick.label}</span>
              <span className="gs-pick__date">{short(pick.iso)}</span>
            </button>
          );
        })}
      </div>

      <div className="gs-daterow">
        <input
          id={id}
          type="date"
          className="dg-input dg-input--date"
          value={value}
          disabled={undecided}
          /* No past dates — a delivery cannot be planned for yesterday. */
          min={min}
          onChange={(e) => onDate(e.target.value)}
          aria-label={step1.date.dateLabel}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errId : undefined}
        />
        <button
          type="button"
          role="checkbox"
          aria-checked={undecided}
          className="gs-chip gs-chip--check"
          onClick={onUndecided}
        >
          <span className="gs-chip__tick" aria-hidden>
            <Check size={11} strokeWidth={3} />
          </span>
          {step1.date.undecidedLabel}
        </button>
      </div>

      <FieldError id={errId} message={error} />
    </div>
  );
}
