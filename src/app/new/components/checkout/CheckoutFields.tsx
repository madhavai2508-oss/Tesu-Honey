"use client";

import { Reveal } from "../Reveal";

/**
 * Checkout's building blocks — the step card, the text field, the select.
 *
 * One place, so all four steps look and behave the same: same box, same
 * height, same way of showing an error. Every step writing its own markup
 * would drift apart.
 *
 * FIELDS HAVE A VISIBLE LABEL. It sits inside the box and floats up when
 * the field is focused or filled (`.sx-field` in `shop.css`), so a field
 * never relies on a placeholder alone — the label does not vanish once you
 * type, and a screen reader gets a real `<label>`.
 *
 * Errors appear under the field, in words that say what to fix; the field
 * shakes once when the error arrives.
 */

export function CheckoutStep({
  n,
  title,
  helper,
  children,
}: {
  n: number;
  title: string;
  helper: string;
  children: React.ReactNode;
}) {
  return (
    /* Each step slides in the first time it scrolls into view — one at a
       time, so a long form reads as a sequence rather than a wall */
    <Reveal once y={20}>
      <section className="dn-co-step">
        <header className="dn-co-step-head">
          <span aria-hidden className="dn-co-step-n">
            {n}
          </span>
          <div>
            <h2 className="dn-co-step-title">{title}</h2>
            <p className="dn-co-step-helper">{helper}</p>
          </div>
        </header>
        <div className="dn-co-step-body">{children}</div>
      </section>
    </Reveal>
  );
}

export function Field({
  id,
  label,
  value,
  onChange,
  error,
  type = "text",
  inputMode,
  autoComplete,
  maxLength,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  type?: string;
  inputMode?: "text" | "email" | "numeric" | "tel";
  autoComplete?: string;
  maxLength?: number;
}) {
  return (
    <div className={`sx-field${error ? " is-invalid" : ""}`}>
      {/* `placeholder=" "` is what lets CSS tell "empty" from "filled" */}
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        maxLength={maxLength}
        placeholder=" "
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
      />
      <label htmlFor={id}>{label}</label>
      {error && (
        <p id={`${id}-err`} className="sx-field-msg" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function SelectField({
  id,
  label,
  value,
  onChange,
  options,
  error,
  autoComplete,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly { code: string; name: string }[];
  error?: string;
  autoComplete?: string;
  hint?: string;
}) {
  return (
    <div className={`sx-field sx-select${error ? " is-invalid" : ""}`}>
      <select
        id={id}
        value={value}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
      >
        <option value="">Select</option>
        {options.map((o) => (
          <option key={o.code} value={o.code}>
            {o.name}
          </option>
        ))}
      </select>
      <label htmlFor={id}>{label}</label>
      {/* Own chevron instead of the native arrow, so it matches the inputs */}
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="sx-select-chev">
        <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {error ? (
        <p id={`${id}-err`} className="sx-field-msg" role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="dn-co-hint">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function TextArea({
  id,
  label,
  placeholder,
  value,
  onChange,
}: {
  id: string;
  label: string;
  /** An example shown under the box ("E.g. leave at the main gate") */
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="sx-field">
      <textarea
        id={id}
        rows={3}
        value={value}
        placeholder=" "
        onChange={(e) => onChange(e.target.value)}
      />
      <label htmlFor={id}>{label}</label>
      <p className="dn-co-eg">{placeholder}</p>
    </div>
  );
}
