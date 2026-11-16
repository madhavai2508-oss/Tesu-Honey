"use client";

import { ArrowRight } from "lucide-react";
import type { LeadSource } from "../lead-types";
import { useGiftingForm } from "./form/FormProvider";

/**
 * Every primary CTA on the page. It does exactly one thing: open the
 * requirement form, tagged with where it was pressed.
 *
 * There is no `href` variant on purpose. The blueprint's rule is that
 * the CTA must not open a calendar, a WhatsApp chat or a product page
 * — it captures the requirement first and routes afterwards. Giving
 * this component the ability to link somewhere would make breaking
 * that rule a one-word change.
 *
 * The arrow in a circle is dihat.in's own primary-button mark
 * ("Explore our honeys →"). Small buttons (the header) leave it off.
 */
export function PlanButton({
  label,
  source,
  variant = "primary",
  block = true,
  arrow = variant === "primary",
  className = "",
}: {
  label: string;
  source: LeadSource;
  variant?: "primary" | "ghost";
  block?: boolean;
  arrow?: boolean;
  className?: string;
}) {
  const { openForm } = useGiftingForm();

  return (
    <button
      type="button"
      onClick={() => openForm(source)}
      className={`dg-btn dg-btn--${variant} ${block ? "dg-btn--block" : ""} ${className}`}
    >
      {label}
      {arrow ? (
        <span className="dg-btn__arrow" aria-hidden="true">
          <ArrowRight size={12} strokeWidth={2} />
        </span>
      ) : null}
    </button>
  );
}
