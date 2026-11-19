"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import { todayLocal } from "./form-summary";

/*
  A date picker that looks like the rest of the form, instead of the browser's own (which differs
  on every device and cannot be styled). It stores and reports the same thing as `<input type="date">`:
  a yyyy-mm-dd string, on the visitor's own calendar. The calendar opens inline under the button, so
  it can never be clipped by the pop-up. Mouse, touch and keyboard all work (arrows move by a day or
  a week, Page Up/Down by a month, Home/End to the week's ends, Enter picks, Escape closes just the
  calendar and not the whole form).
*/

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const shift = (s: string, days: number) => {
  const d = parse(s);
  return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
};
const shiftMonth = (s: string, months: number) => {
  const d = parse(s);
  // Clamp the day: 31 Jan + 1 month is 28/29 Feb, not 3 March
  const last = new Date(d.getFullYear(), d.getMonth() + months + 1, 0).getDate();
  return iso(new Date(d.getFullYear(), d.getMonth() + months, Math.min(d.getDate(), last)));
};

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const monthName = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" });
const fullDay = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const shown = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "long", year: "numeric" });

export function DatePicker({
  id,
  value,
  min,
  disabled,
  invalid,
  describedBy,
  label,
  placeholder = "Choose a date",
  onChange,
}: {
  id: string;
  /** yyyy-mm-dd, or "" */
  value: string;
  /** yyyy-mm-dd: no day before this can be picked */
  min: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  label: string;
  placeholder?: string;
  onChange: (iso: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [today] = useState(todayLocal);
  const [focusIso, setFocusIso] = useState(value || min);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);

  const view = parse(focusIso); // the month on screen is the month of the focused day
  const year = view.getFullYear();
  const month = view.getMonth();

  // Focus the day after keyboard moves and on opening, never after a mouse click on the arrows
  useEffect(() => {
    if (!open || !moveFocus.current) return;
    moveFocus.current = false;
    wrap.current?.querySelector<HTMLButtonElement>(`[data-iso="${focusIso}"]`)?.focus();
  }, [open, focusIso]);

  // A press outside closes it
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const clamp = (s: string) => (s < min ? min : s);

  function toggle() {
    if (open) return setOpen(false);
    setFocusIso(clamp(value || min));
    moveFocus.current = true;
    setOpen(true);
  }

  function pick(s: string) {
    onChange(s);
    setOpen(false);
    trigger.current?.focus();
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      // Close the calendar only: the form pop-up also closes on Escape
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
      return;
    }
    const next: Record<string, string> = {
      ArrowLeft: shift(focusIso, -1),
      ArrowRight: shift(focusIso, 1),
      ArrowUp: shift(focusIso, -7),
      ArrowDown: shift(focusIso, 7),
      PageUp: shiftMonth(focusIso, -1),
      PageDown: shiftMonth(focusIso, 1),
      Home: shift(focusIso, -((parse(focusIso).getDay() + 6) % 7)),
      End: shift(focusIso, 6 - ((parse(focusIso).getDay() + 6) % 7)),
    };
    if (!(e.key in next)) return;
    e.preventDefault();
    moveFocus.current = true;
    setFocusIso(clamp(next[e.key]));
  }

  // 6 weeks, Monday first; days of other months stay blank
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: 42 }, (_, i) => {
    const day = i - lead + 1;
    return day >= 1 && day <= count ? iso(new Date(year, month, day)) : null;
  });
  const canGoBack = iso(new Date(year, month, 0)) >= min; // the last day of last month is still allowed

  return (
    <div className="gs-dp" ref={wrap}>
      <button
        ref={trigger}
        id={id}
        type="button"
        className="dg-input gs-dp__trigger"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={value ? `${label}: ${fullDay.format(parse(value))}` : label}
        data-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        onClick={toggle}
      >
        <CalendarDays size={17} strokeWidth={1.8} aria-hidden />
        <span className={value ? undefined : "gs-dp__placeholder"}>{value ? shown.format(parse(value)) : placeholder}</span>
      </button>

      {open && (
        <div className="gs-dp__panel" role="dialog" aria-label={label} onKeyDown={onKey}>
          <div className="gs-dp__head">
            <button type="button" className="gs-dp__nav" aria-label="Previous month" disabled={!canGoBack} onClick={() => setFocusIso(clamp(shiftMonth(focusIso, -1)))}>
              <ChevronLeft size={18} aria-hidden />
            </button>
            <p className="gs-dp__month" aria-live="polite">{monthName.format(view)}</p>
            <button type="button" className="gs-dp__nav" aria-label="Next month" onClick={() => setFocusIso(shiftMonth(focusIso, 1))}>
              <ChevronRight size={18} aria-hidden />
            </button>
          </div>

          <div className="gs-dp__week" aria-hidden>
            {WEEKDAYS.map((d, i) => <span key={i}>{d}</span>)}
          </div>

          <div className="gs-dp__days">
            {cells.map((s, i) =>
              s === null ? (
                <span key={i} aria-hidden />
              ) : (
                <button
                  key={s}
                  type="button"
                  data-iso={s}
                  className="gs-dp__day"
                  tabIndex={s === focusIso ? 0 : -1}
                  disabled={s < min}
                  aria-label={fullDay.format(parse(s))}
                  aria-pressed={s === value}
                  aria-current={s === today ? "date" : undefined}
                  onClick={() => pick(s)}
                >
                  {Number(s.slice(8))}
                </button>
              ),
            )}
          </div>
        </div>
      )}
    </div>
  );
}
