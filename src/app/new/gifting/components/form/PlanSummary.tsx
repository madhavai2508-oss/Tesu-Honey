import { formChrome } from "../../form-content";
import type { LeadDraft } from "../../lead-types";
import { NoteTick } from "./NoteTick";
import { budgetText, dateText, quantityText, recipientsText, requirementsText } from "./form-summary";

/**
 * The plan so far, as one line per answer, in the rail beside the questions.
 * It is a read-only note, not a form: no empty circles (they read as radio
 * buttons or required steps). Each line has a custom mark (NoteTick): a dashed
 * blank until answered, then a gold tick that draws itself in. An unanswered
 * row says "Not set yet" in faint italics. A changed answer slides in over the
 * old one. Same wording as the recap on the success screen, same helpers.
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
            <NoteTick done={!!row.value} />
            {row.label}
          </dt>
          <dd key={row.value}>{row.value || formChrome.summaryEmpty}</dd>
        </div>
      ))}
    </dl>
  );
}
