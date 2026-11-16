"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, ChevronLeft, X } from "lucide-react";
import {
  EMPTY_DRAFT,
  isValidIndianMobile,
  mobileInput,
  mobileProblem,
  normaliseIndianMobile,
  type LeadDraft,
} from "../../lead-types";
import { cityLabel, isKnownCityLabel, resolveCity, searchCities, type IndianCity } from "../../india-cities";
import { isGiftType } from "../../gift-types";
import { forgetContact, loadContact, saveContact } from "./contact-memory";
import { emit } from "../../gifting-events";
import { cityField, contactMemory, formChrome, giftStep, phoneMessages, states, step1, step2, step3, validation } from "../../form-content";
import { externalRoutes } from "../../lead-routing";
import { HeadlineText } from "../ui";
import { useGiftingForm } from "./FormProvider";
import { giftText, todayLocal } from "./form-summary";
import { contact } from "../../../footer-content";
import { SuccessPanel, type SubmitResult } from "./SuccessPanel";
import { FieldError } from "./choice-utils";
import { MultiChoiceCards, SingleChoiceCards } from "./ChoiceCards";
import { DateField } from "./DateField";
import { GiftBox } from "./GiftBox";
import { GiftBuilder } from "./GiftBuilder";
import { PlanSummary } from "./PlanSummary";
import { QuantityScale } from "./QuantityScale";
import { StepTrail } from "./StepTrail";

/**
 * ─────────────────────────────────────────────────────────────
 *  THE REQUIREMENT FORM
 * ─────────────────────────────────────────────────────────────
 *  Three steps, exactly as the blueprint defines them:
 *    1  requirement size   quantity · budget · delivery date
 *    2  experience         recipient groups · requirements · note
 *    3  contact            name · company · phone · email · city · consent
 *
 *  Full-screen sheet on a phone, centred 660px dialog on desktop — the
 *  switch is CSS only, so there is one form, not two.
 *
 *  IN DIHAT.IN'S HAND. Step headings are the page's headlines — Cormorant
 *  with an italic olive accent and the short rule. Quantity is a set of
 *  tiles with the number set large; every other choice is a pill, so the
 *  twelve options on step 2 fit a phone screen instead of a long list.
 *  Steps 2 and 3 open with a one-line recap of what was already answered,
 *  each part a way back to change it.
 *
 *  ANSWERS ARE RETAINED. Closing the sheet to re-read a section, then
 *  reopening, must not wipe step 1. The draft survives close/reopen and
 *  is mirrored to sessionStorage so a refresh does not lose it either.
 *  Contact details are NOT mirrored — a shared or borrowed phone should
 *  not hand the next visitor someone's number.
 * ─────────────────────────────────────────────────────────────
 */

/** 0 is the gift box; 1–3 are the blueprint's three steps. */
type Step = 0 | 1 | 2 | 3;
const TOTAL_STEPS = 4;
type Field = keyof typeof validation;
type Errors = Partial<Record<Field, string>>;
type SubmitProblem = "network" | "rate";

const DRAFT_KEY = "dihat.gifting.draft";

/** Long enough for a slow venue connection; short enough to say so. */
const SUBMIT_TIMEOUT_MS = 15_000;

/** Fields in the order they appear — the first invalid one receives focus. */
const FIELD_ORDER: Record<Step, Field[]> = {
  0: ["giftType"],
  1: ["quantity", "budget", "date"],
  2: ["recipients"],
  3: ["name", "company", "phone", "email", "city", "consent"],
};

const STEP_OF: Record<Field, Step> = {
  giftType: 0,
  quantity: 1,
  budget: 1,
  date: 1,
  recipients: 2,
  name: 3,
  company: 3,
  phone: 3,
  email: 3,
  city: 3,
  consent: 3,
};

/** The fields safe to persist between refreshes. No contact details. */
function persistable(d: LeadDraft) {
  const { giftType, quantity, budget, deliveryDate, dateUndecided, recipients, requirements } = d;
  return { giftType, quantity, budget, deliveryDate, dateUndecided, recipients, requirements };
}

/* ═══════════════ VALIDATION ═══════════════ */

function validate(step: Step, d: LeadDraft): Errors {
  const e: Errors = {};

  if (step === 0) {
    if (!isGiftType(d.giftType)) e.giftType = validation.giftType;
  }

  if (step === 1) {
    if (!d.quantity) e.quantity = validation.quantity;
    if (!d.budget) e.budget = validation.budget;
    /* Typed dates skip the picker's `min`, so the floor is checked here too. */
    if (!d.dateUndecided && (!d.deliveryDate || d.deliveryDate < todayLocal())) e.date = validation.date;
  }

  if (step === 2) {
    if (d.recipients.length === 0) e.recipients = validation.recipients;
  }

  if (step === 3) {
    if (!d.name.trim()) e.name = validation.name;
    if (!d.company.trim()) e.company = validation.company;
    const phone = mobileProblem(d.phone);
    if (phone) e.phone = phoneMessages[phone];
    /* Optional — but if something is typed, it has to be an address. */
    if (d.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) e.email = validation.email;
    /* Only a city picked from the list — free text let "hibk" through. */
    if (!isKnownCityLabel(d.city)) e.city = validation.city;
    if (!d.consent) e.consent = validation.consent;
  }

  return e;
}

/* ═══════════════ FIELD PIECES ═══════════════ */

function TextField({
  field,
  label,
  optional,
  value,
  onChange,
  error,
  type = "text",
  autoComplete,
  inputMode,
  prefix,
  maxLength,
}: {
  field: Field;
  label: string;
  optional?: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  type?: string;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  prefix?: string;
  maxLength?: number;
}) {
  const id = useId();
  const errId = useId();

  const input = (
    <input
      id={id}
      type={type}
      className="dg-input"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      autoComplete={autoComplete}
      inputMode={inputMode}
      maxLength={maxLength}
      aria-required={optional ? undefined : true}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errId : undefined}
    />
  );

  return (
    <div className="dg-field" data-field={field}>
      <label htmlFor={id} className="dg-field__label">
        {label}
        {optional ? <span className="dg-field__optional"> — {optional}</span> : null}
      </label>
      {prefix ? (
        <div className="dg-input-group" data-invalid={error ? true : undefined}>
          <span className="dg-input-group__prefix" aria-hidden>
            {prefix}
          </span>
          {input}
        </div>
      ) : (
        input
      )}
      <FieldError id={errId} message={error} />
    </div>
  );
}

/**
 * The mobile number. Digits only, ten at most: letters and spaces never
 * reach the field, and a pasted "+91 93000 60494" or "093000 60494" is
 * trimmed to its ten digits. A problem is shown when the visitor leaves
 * the field, not while they are still typing, and a tick confirms a
 * number that will be accepted.
 */
function PhoneField({
  value,
  onChange,
  onLeave,
  error,
}: {
  value: string;
  onChange: (digits: string) => void;
  onLeave: () => void;
  error?: string;
}) {
  const id = useId();
  const errId = useId();
  const valid = isValidIndianMobile(value);

  return (
    <div className="dg-field" data-field="phone">
      <label htmlFor={id} className="dg-field__label">
        {step3.fields.phone.label}
      </label>
      <div className="dg-input-group" data-invalid={error ? true : undefined}>
        <span className="dg-input-group__prefix" aria-hidden>
          {formChrome.phonePrefix}
        </span>
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="tel-national"
          className="dg-input"
          value={value}
          /* No maxLength: it would cut a pasted "+91 …" before it is cleaned. */
          onChange={(e) => onChange(mobileInput(e.target.value))}
          onBlur={onLeave}
          aria-required="true"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errId : undefined}
        />
        {valid ? (
          <span className="dg-field__ok" aria-hidden>
            <Check size={15} strokeWidth={2.4} />
          </span>
        ) : null}
      </div>
      <FieldError id={errId} message={error} />
    </div>
  );
}

/**
 * The city: a search over Indian cities, not free text.
 *
 * A combobox in the ARIA sense — arrow keys move through the suggestions,
 * Enter picks, Escape closes, and a screen reader hears how many cities
 * match. Typing a full name ("indore", "Bangalore") and moving on picks it
 * without a tap; anything that matches no single city is flagged when the
 * visitor leaves. What the lead stores is the list's own label, state
 * included.
 */
function CityField({
  value,
  onChange,
  onInvalid,
  error,
}: {
  value: string;
  onChange: (label: string) => void;
  onInvalid: () => void;
  error?: string;
}) {
  const id = useId();
  const listId = useId();
  const errId = useId();
  const hintId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = useMemo(() => searchCities(query), [query]);
  const showList = open && query.trim().length > 0;

  const choose = (city: IndianCity) => {
    const label = cityLabel(city);
    setQuery(label);
    setOpen(false);
    onChange(label);
  };

  return (
    <div className="dg-field dg-combo" data-field="city" ref={wrapRef}>
      <label htmlFor={id} className="dg-field__label">
        {step3.fields.city.label}
      </label>
      <div className="dg-combo__control">
        <input
          id={id}
          type="text"
          role="combobox"
          className="dg-input"
          value={query}
          placeholder={cityField.placeholder}
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          maxLength={60}
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
          aria-required="true"
          aria-invalid={error ? true : undefined}
          aria-describedby={[hintId, error ? errId : ""].join(" ").trim()}
          onFocus={() => {
            /* On a phone the keyboard covers the lower half; lift the field
               so the suggestions below it stay in view. */
            if (window.matchMedia("(pointer: coarse)").matches) {
              wrapRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
            }
            /* The list opens on typing, not on focus: focus can arrive from a
               failed submit, and the list would then cover the error. */
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
            /* Editing a picked city un-picks it until another is chosen. */
            if (value) onChange("");
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
              if (results.length) {
                setActive((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
              }
            } else if (e.key === "Enter" && showList && results[active]) {
              e.preventDefault();
              choose(results[active]);
            } else if (e.key === "Escape" && showList) {
              e.stopPropagation();
              setOpen(false);
            }
          }}
          onBlur={() => {
            setOpen(false);
            if (value) return;
            const typed = resolveCity(query);
            if (typed) choose(typed);
            else if (query.trim()) onInvalid();
          }}
        />
        {value ? (
          <span className="dg-field__ok" aria-hidden>
            <Check size={15} strokeWidth={2.4} />
          </span>
        ) : null}

        {showList && results.length > 0 ? (
          <ul id={listId} role="listbox" className="dg-combo__list" aria-label={step3.fields.city.label}>
            {results.map((city, i) => (
              <li
                key={cityLabel(city)}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className="dg-combo__option"
                /* Keeps focus in the input, so the click lands before blur. */
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(city)}
              >
                <span className="dg-combo__name">{city.name}</span>
                {city.name !== city.state ? <span className="dg-combo__state">{city.state}</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
        {showList && results.length === 0 ? <p className="dg-combo__empty">{cityField.noMatch}</p> : null}
      </div>
      <p id={hintId} className="dg-field__note">
        {cityField.hint}
      </p>
      <p className="sr-only" aria-live="polite">
        {showList ? cityField.results(results.length) : ""}
      </p>
      <FieldError id={errId} message={error} />
    </div>
  );
}

/* ═══════════════ THE FORM ═══════════════ */

export function RequirementForm() {
  const { open, source, campaign, closeForm } = useGiftingForm();

  const [step, setStep] = useState<Step>(0);
  /** True while the contact step holds details remembered from an earlier request. */
  const [remembered, setRemembered] = useState(false);
  const [draft, setDraft] = useState<LeadDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<SubmitProblem | null>(null);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [started, setStarted] = useState(false);
  /** The honeypot. No person sees this field; a bot fills it. */
  const [website, setWebsite] = useState("");
  /** Bumped on every failed "Continue", so focus moves even when the errors are unchanged. */
  const [attempt, setAttempt] = useState(0);

  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  /* Restore the non-contact part of a draft after a refresh, and the
     contact details kept for 24 hours after an earlier request. */
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(DRAFT_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only storage; restored once on mount
      if (saved) setDraft((d) => ({ ...d, ...JSON.parse(saved) }));
    } catch {
      /* Nothing to restore, or storage blocked. Start clean. */
    }
    const contact = loadContact();
    if (contact) {
      setDraft((d) => ({ ...d, ...contact }));
      setRemembered(true);
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(persistable(draft)));
    } catch {
      /* Retention across refresh is a convenience, not a requirement. */
    }
  }, [draft]);

  /* Move focus to the step heading whenever the step changes, and scroll
     the sheet back to its top — otherwise "Continue" at the bottom of
     step 1 lands the visitor at the bottom of step 2. */
  useEffect(() => {
    if (!open) return;
    bodyRef.current?.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [open, step, result]);

  /* After a failed attempt, take the visitor to the first thing to fix.
     A sighted visitor sees it scroll into view; a screen reader lands on
     the control and hears its error. */
  useEffect(() => {
    if (attempt === 0) return;
    const first = FIELD_ORDER[step].find((f) => errors[f]);
    if (!first) return;
    const wrap = bodyRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`);
    const target = wrap?.querySelector<HTMLElement>(
      'input:not([disabled]):not([type="hidden"]), textarea, [role="radio"][tabindex="0"], [role="checkbox"], [role="radio"]',
    );
    wrap?.scrollIntoView({ block: "center", behavior: "smooth" });
    target?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs per attempt; errors and step are read at that moment
  }, [attempt]);

  /* Escape closes; Tab stays inside. The sheet is a modal dialog, and a
     keyboard that tabs out of it lands on a page it cannot see. */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeForm();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;

      const focusable = [
        ...dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((el) => el.offsetParent !== null);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const inside = dialogRef.current.contains(active);

      if (e.shiftKey && (active === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeForm]);

  if (!open) return null;

  /** Update one field, clearing its error as soon as it is touched. */
  const set = <K extends keyof LeadDraft>(key: K, value: LeadDraft[K]) => {
    if (!started) {
      /* `form_start` — "first meaningful form interaction". Opening the
         sheet is not meaningful; answering the first question is. */
      setStarted(true);
      emit("form_start", { source });
    }
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => {
      const fieldKey = (key === "deliveryDate" || key === "dateUndecided" ? "date" : key) as Field;
      if (!(fieldKey in e)) return e;
      const next = { ...e };
      delete next[fieldKey];
      return next;
    });
    setProblem(null);
  };

  const fail = (e: Errors) => {
    setErrors(e);
    setAttempt((n) => n + 1);
  };

  const next = () => {
    const e = validate(step, draft);
    if (Object.keys(e).length > 0) return fail(e);

    setErrors({});
    emit("form_step_complete", { step: step + 1 });
    setStep((s) => (s < 3 ? ((s + 1) as Step) : s));
  };

  const back = () => {
    setErrors({});
    if (step === 0) closeForm();
    else setStep((s) => (s - 1) as Step);
  };

  const goTo = (s: Step) => {
    setErrors({});
    setStep(s);
  };

  const submit = async () => {
    /* Every step, not just this one: the recap lets a visitor jump back and
       change an earlier answer, and a gift box must never be missing. */
    for (const s of [0, 1, 2, 3] as Step[]) {
      const e = validate(s, draft);
      if (Object.keys(e).length > 0) {
        setStep(s);
        return fail(e);
      }
    }

    setErrors({});
    setSubmitting(true);
    setProblem(null);

    const payload: LeadDraft = {
      ...draft,
      phone: normaliseIndianMobile(draft.phone),
      source,
      campaign,
    };

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), SUBMIT_TIMEOUT_MS);

    try {
      const res = await fetch("/api/gifting-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, website }),
        signal: controller.signal,
      });

      if (res.status === 422) {
        /* The server disagreed about one answer. Take the visitor to it
           with its message, rather than a generic failure. */
        const body = (await res.json().catch(() => ({}))) as { field?: string };
        const field = body.field as Field | undefined;
        if (field && field in STEP_OF) {
          setStep(STEP_OF[field]);
          fail({ [field]: validation[field] });
          return;
        }
      }

      if (res.status === 429) {
        setProblem("rate");
        return;
      }

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as SubmitResult;

      emit("form_step_complete", { step: TOTAL_STEPS });
      /* Tier and route only. No name, number, email or note — the
         scrubber in `gifting-events.ts` would strip them anyway. */
      emit("lead_submit", { route: data.route, tier: data.tier, source });

      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        /* Stale draft left behind; harmless. */
      }
      /* Kept 24 hours on this device, so the next gift box skips the typing. */
      saveContact({ name: draft.name, company: draft.company, phone: draft.phone, email: draft.email, city: draft.city });
      setResult(data);
    } catch {
      /* Answers stay exactly as they were. The blueprint requires a
         network-error state, and the worst version of one is a form that
         clears itself on failure. */
      setProblem("network");
    } finally {
      window.clearTimeout(timer);
      setSubmitting(false);
    }
  };

  /* The honeys in the box, for the rail and the strip */
  const chosen = draft.giftType ? draft.giftType.split("-") : [];
  const boxLabel = giftText(draft) || formChrome.railEmpty;
  const heading = step === 0 ? giftStep.heading : step === 1 ? step1.heading : step === 2 ? step2.heading : step3.heading;

  /** A second gift box: a fresh request, the same person. */
  const planAnother = () => {
    setDraft((d) => ({
      ...EMPTY_DRAFT,
      name: d.name,
      company: d.company,
      phone: d.phone,
      email: d.email,
      city: d.city,
    }));
    setRemembered(true);
    setErrors({});
    setProblem(null);
    setResult(null);
    setStep(0);
  };

  const clearRemembered = () => {
    forgetContact();
    setDraft((d) => ({ ...d, name: "", company: "", phone: "", email: "", city: "" }));
    setRemembered(false);
  };

  return (
    <>
      <div className="dg-form-backdrop" onClick={closeForm} aria-hidden />

      <div ref={dialogRef} className="dg-form gs" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        {/* ---- The rail: the box being filled, and the plan so far ----
            Beside the questions on a desktop. On a phone it folds into the
            strip under the header (see `.gs-strip`). */}
        <aside className="gs-rail" aria-hidden={result ? undefined : true}>
          <p className="gs-rail__eyebrow">{formChrome.railTitle}</p>
          <GiftBox selected={chosen} label={boxLabel} sealed={Boolean(result)} />
          <p className="gs-rail__now">{result ? formChrome.sealed : giftText(draft) || formChrome.railEmpty}</p>
          <PlanSummary draft={draft} />
          <p className="gs-rail__foot">
            {formChrome.reassurance}{" "}
            <a href={contact.tel} tabIndex={-1}>
              {contact.phone}
            </a>
          </p>
        </aside>

        <div className="gs-main">
          {/* ---- Head: back · trail · close ---- */}
          <div className="dg-form__head">
            <div className="dg-form__headrow">
              {result ? (
                <span className="dg-form__spacer" />
              ) : (
                <button
                  type="button"
                  className="dg-form__icon dg-form__back"
                  onClick={back}
                  aria-label={step === 0 ? formChrome.closeLabel : formChrome.backLabel}
                >
                  <ChevronLeft size={22} strokeWidth={1.5} aria-hidden />
                </button>
              )}

              {!result ? <StepTrail step={step} onGo={goTo} /> : <span className="gs-sealed">{formChrome.sealed}</span>}

              <button type="button" className="dg-form__icon dg-form__close" onClick={closeForm} aria-label={formChrome.closeLabel}>
                <X size={20} strokeWidth={1.5} aria-hidden />
              </button>
            </div>
          </div>

          {/* The small-screen version of the rail */}
          {!result ? (
            <div className="gs-strip" aria-hidden>
              <GiftBox compact selected={chosen} label={boxLabel} />
              <p>{giftText(draft) || formChrome.railEmpty}</p>
            </div>
          ) : null}

        {/* ---- Body ---- */}
        <div className="dg-form__body" ref={bodyRef}>
          {result ? (
            <SuccessPanel result={result} draft={draft} headingRef={headingRef} titleId={titleId} onPlanAnother={planAnother} />
          ) : (
            /* Keyed by step, so each step arrives rather than swapping in place. */
            <div key={step} className="dg-form__step">
              <h2 id={titleId} ref={headingRef} tabIndex={-1} className="dg-form__heading">
                <HeadlineText headline={heading} />
              </h2>
              <span className="dg-rule" aria-hidden />

              {step === 0 ? (
                <GiftBuilder value={draft.giftType} onChange={(v) => set("giftType", v)} error={errors.giftType} />
              ) : null}

              {step === 1 ? (
                <>
                  <QuantityScale value={draft.quantity} onChange={(v) => set("quantity", v)} error={errors.quantity} />

                  {/* Budget bands are intentionally absent until Dihat's
                      commercial range is confirmed — see form-content.ts. */}
                  <SingleChoiceCards
                    field="budget"
                    label={step1.budget.label}
                    options={step1.budget.options}
                    value={draft.budget}
                    onChange={(v) => set("budget", v)}
                    error={errors.budget}
                  />

                  <DateField
                    id={`${titleId}-date`}
                    value={draft.deliveryDate}
                    undecided={draft.dateUndecided}
                    min={todayLocal()}
                    error={errors.date}
                    errId={`${titleId}-date-err`}
                    onDate={(iso) => {
                      set("dateUndecided", false);
                      set("deliveryDate", iso);
                    }}
                    onUndecided={() => {
                      const undecided = !draft.dateUndecided;
                      set("dateUndecided", undecided);
                      if (undecided) setDraft((d) => ({ ...d, dateUndecided: true, deliveryDate: "" }));
                    }}
                  />
                </>
              ) : null}

              {step === 2 ? (
                <>
                  <MultiChoiceCards
                    field="recipients"
                    label={step2.recipients.label}
                    hint={step2.recipients.hint}
                    options={step2.recipients.options}
                    values={draft.recipients}
                    onChange={(v) => set("recipients", v)}
                    error={errors.recipients}
                  />
                  <MultiChoiceCards
                    label={step2.requirements.label}
                    hint={step2.requirements.hint}
                    options={step2.requirements.options}
                    values={draft.requirements}
                    onChange={(v) => set("requirements", v)}
                  />
                  <div className="dg-field">
                    <label htmlFor={`${titleId}-note`} className="dg-field__label">
                      {step2.note.label}
                      <span className="dg-field__optional"> — {step2.note.optional}</span>
                    </label>
                    <textarea
                      id={`${titleId}-note`}
                      className="dg-textarea"
                      value={draft.note}
                      maxLength={1000}
                      rows={3}
                      onChange={(e) => set("note", e.target.value)}
                    />
                  </div>
                </>
              ) : null}

              {step === 3 ? (
                <>
                  {remembered && draft.name ? (
                    <p className="dg-remembered">
                      {contactMemory.remembered}{" "}
                      <button type="button" className="dg-remembered__clear" onClick={clearRemembered}>
                        {contactMemory.clear}
                      </button>
                    </p>
                  ) : null}
                  <div className="dg-fields">
                    <TextField field="name" label={step3.fields.name.label} value={draft.name} onChange={(v) => set("name", v)} error={errors.name} autoComplete="name" maxLength={120} />
                    <TextField field="company" label={step3.fields.company.label} value={draft.company} onChange={(v) => set("company", v)} error={errors.company} autoComplete="organization" maxLength={160} />
                    <PhoneField
                      value={draft.phone}
                      onChange={(v) => set("phone", v)}
                      onLeave={() => {
                        const problem = mobileProblem(draft.phone);
                        if (problem && problem !== "empty") setErrors((e) => ({ ...e, phone: phoneMessages[problem] }));
                      }}
                      error={errors.phone}
                    />
                    <TextField field="email" label={step3.fields.email.label} optional={step3.fields.email.optional} value={draft.email} onChange={(v) => set("email", v)} error={errors.email} type="email" inputMode="email" autoComplete="email" maxLength={160} />
                    <CityField
                      value={draft.city}
                      onChange={(label) => set("city", label)}
                      onInvalid={() => setErrors((e) => ({ ...e, city: validation.city }))}
                      error={errors.city}
                    />
                  </div>

                  {/* The honeypot. Off-screen, out of the tab order and hidden
                      from assistive technology, so only a bot can fill it. */}
                  <div className="dg-hp" aria-hidden="true">
                    <label>
                      Website
                      <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
                    </label>
                  </div>

                  {/* Never pre-checked — `EMPTY_DRAFT.consent` is false and
                      nothing in this file sets it except the visitor. */}
                  <div className="dg-field" data-field="consent">
                    <label className="dg-consent">
                      <input
                        type="checkbox"
                        checked={draft.consent}
                        onChange={(e) => set("consent", e.target.checked)}
                        aria-required="true"
                        aria-invalid={errors.consent ? true : undefined}
                        aria-describedby={errors.consent ? `${titleId}-consent-err` : undefined}
                      />
                      <span className="dg-consent__box" aria-hidden>
                        <Check size={12} strokeWidth={3} />
                      </span>
                      <span className="dg-consent__text">
                        {step3.consent.text} <PolicyLink />
                      </span>
                    </label>
                    <FieldError id={`${titleId}-consent-err`} message={errors.consent} />
                  </div>
                </>
              ) : null}

              {problem ? (
                <div className="dg-form__alert" role="alert">
                  <p className="dg-form__alert-heading">
                    {problem === "rate" ? states.rateLimitedHeading : states.networkErrorHeading}
                  </p>
                  <p>{problem === "rate" ? states.rateLimitedBody : states.networkErrorBody}</p>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* ---- Foot: the one action for this step ---- */}
        {!result ? (
          <div className="dg-form__foot">
            {step > 0 ? (
              <button type="button" className="gs-back" onClick={back}>
                <ChevronLeft size={16} strokeWidth={2} aria-hidden />
                {formChrome.backLabel}
              </button>
            ) : null}
            {step === 3 ? <p className="dg-form__promise">{formChrome.reassurance}</p> : null}
            {step < 3 ? (
              <button type="button" className="dg-btn dg-btn--primary dg-form__action" onClick={next}>
                {step === 0 ? giftStep.next : step === 1 ? step1.next : step2.next}
                <span className="dg-btn__arrow" aria-hidden>
                  <ArrowRight size={12} strokeWidth={2.2} />
                </span>
              </button>
            ) : (
              <button
                type="button"
                className="dg-btn dg-btn--primary dg-form__action"
                onClick={submit}
                disabled={submitting}
                aria-busy={submitting}
              >
                {submitting ? states.submitting : problem ? states.retry : step3.submit}
                {!submitting ? (
                  <span className="dg-btn__arrow" aria-hidden>
                    <ArrowRight size={12} strokeWidth={2.2} />
                  </span>
                ) : (
                  <span className="dg-spinner" aria-hidden />
                )}
              </button>
            )}
          </div>
        ) : null}
        </div>
      </div>
    </>
  );
}

/**
 * The consent line's policy link.
 *
 * The privacy policy is still an open "digital input" in the blueprint.
 * Until its URL is configured this renders as plain text rather than a
 * link to `#` — a consent checkbox whose policy link goes nowhere is
 * worse than one that honestly has no link yet.
 */
function PolicyLink() {
  const href = externalRoutes.privacyPolicyUrl;
  if (!href) return <span className="dg-consent__policy">{step3.consent.policyLabel}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="dg-consent__policy">
      {step3.consent.policyLabel}
    </a>
  );
}
