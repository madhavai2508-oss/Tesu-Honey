import { Check } from "lucide-react";

import { formChrome } from "../../form-content";
import type { LeadDraft } from "../../lead-types";
import { budgetText, dateText, quantityText, recipientsText, requirementsText } from "./form-summary";

/**
 * The plan so far, as one line per answer, in the rail beside the questions.
 * A row is faint until it is answered, then fills in with a tick; a changed
 * answer slides in over the old one. It is the same wording as the recap on
 * the success screen, made from the same helpers.
 */
export function PlanSummary({ draft }: { draft: LeadDraft }) {
  const quantity = [quantityText(draft), budgetText(draft)].filter(Boolean).join(" · ");
  const when = draft.deliveryDate || draft.dateUndecided ? dateText(draft) : "";
  const people = recipientsText(draft);
  const needs = requirementsText(draft);

  const rows = [
    { key: "gifts", label: formChrome.summary.gifts, value: quantity },
    { key: "delivery", label: formChrome.summary.delivery, value: when },
    { key: "for", label: formChrome.summary.for, value: people },
    { key: "needs", label: formChrome.summary.needs, value: needs },
  ];

  return (
    <dl className="gs-summary">
      {rows.map((row) => (
        <div key={row.key} className={`gs-summary__row${row.value ? " is-done" : ""}`}>
          <dt>
            <span className="gs-summary__tick" aria-hidden>
              <Check size={10} strokeWidth={3.2} />
            </span>
            {row.label}
          </dt>
          <dd key={row.value}>{row.value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
