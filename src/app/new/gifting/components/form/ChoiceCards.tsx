"use client";

import { useId } from "react";
import {
  Check,
  CircleHelp,
  Compass,
  Crown,
  Heart,
  LifeBuoy,
  Layers,
  MapPinned,
  PackageCheck,
  PenLine,
  Star,
  Tag,
  Truck,
  Users,
  CalendarDays,
  type LucideIcon,
} from "lucide-react";

import { FieldError, arrowTo, type Option } from "./choice-utils";

/**
 * Icon cards for the choices that are about meaning rather than numbers.
 * A card is a button with an icon, a label and a tick that draws itself.
 */

const ICONS: Record<string, LucideIcon> = {
  // budget
  guidance: Compass,
  undecided: CircleHelp,
  // recipient groups
  "key-clients": Star,
  partners: Truck,
  leadership: Crown,
  employees: Users,
  delegates: CalendarDays,
  personal: Heart,
  // requirements
  branding: Tag,
  message: PenLine,
  tiers: Layers,
  "multi-address": MapPinned,
  sample: PackageCheck,
  help: LifeBuoy,
};

function Card({
  role,
  checked,
  option,
  index,
  tabIndex,
  onClick,
  onKeyDown,
}: {
  role: "radio" | "checkbox";
  checked: boolean;
  option: Option;
  index: number;
  tabIndex?: number;
  onClick: () => void;
  onKeyDown?: React.KeyboardEventHandler<HTMLButtonElement>;
}) {
  const Icon = ICONS[option.id] ?? Star;
  return (
    <button
      type="button"
      role={role}
      aria-checked={checked}
      tabIndex={tabIndex}
      className="gs-card"
      style={{ "--i": index } as React.CSSProperties}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <span className="gs-card__icon" aria-hidden>
        <Icon size={20} strokeWidth={1.6} />
      </span>
      <span className="gs-card__label">{option.label}</span>
      <span className="gs-card__tick" aria-hidden>
        <Check size={12} strokeWidth={3} />
      </span>
    </button>
  );
}

/** Exactly one answer: a radiogroup of cards. */
export function SingleChoiceCards({
  field,
  label,
  options,
  value,
  onChange,
  error,
}: {
  field: string;
  label: string;
  options: readonly Option[];
  value: string;
  onChange: (id: string) => void;
  error?: string;
}) {
  const labelId = useId();
  const errId = useId();

  return (
    <div className="dg-field" data-field={field}>
      <p id={labelId} className="dg-field__label">
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-describedby={error ? errId : undefined}
        aria-required="true"
        className="gs-cards gs-cards--two"
      >
        {options.map((option, i) => (
          <Card
            key={option.id}
            role="radio"
            checked={value === option.id}
            option={option}
            index={i}
            tabIndex={value === option.id || (!value && i === 0) ? 0 : -1}
            onClick={() => onChange(option.id)}
            onKeyDown={(e) => arrowTo(e, i, options, onChange)}
          />
        ))}
      </div>
      <FieldError id={errId} message={error} />
    </div>
  );
}

/** Any number of answers: a group of checkbox cards. */
export function MultiChoiceCards({
  field,
  label,
  hint,
  options,
  values,
  onChange,
  error,
}: {
  field?: string;
  label: string;
  hint?: string;
  options: readonly Option[];
  values: string[];
  onChange: (next: string[]) => void;
  error?: string;
}) {
  const labelId = useId();
  const hintId = useId();
  const errId = useId();

  return (
    <div className="dg-field" data-field={field}>
      <p id={labelId} className="dg-field__label">
        {label}
        {hint ? (
          <span id={hintId} className="dg-field__optional">
            {" "}
            — {hint}
          </span>
        ) : null}
      </p>
      <div
        role="group"
        aria-labelledby={labelId}
        aria-describedby={[hint ? hintId : "", error ? errId : ""].join(" ").trim() || undefined}
        className="gs-cards"
      >
        {options.map((option, i) => {
          const checked = values.includes(option.id);
          return (
            <Card
              key={option.id}
              role="checkbox"
              checked={checked}
              option={option}
              index={i}
              onClick={() => onChange(checked ? values.filter((v) => v !== option.id) : [...values, option.id])}
            />
          );
        })}
      </div>
      <FieldError id={errId} message={error} />
    </div>
  );
}
