import { AlertCircle } from "lucide-react";

/**
 * Small pieces every selection widget in the pop-up shares.
 */

export type Option = { id: string; label: string };

/** The line under a field that failed validation. */
export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="dg-field__err" role="alert">
      <AlertCircle size={14} strokeWidth={1.8} aria-hidden />
      {message}
    </p>
  );
}

/** Arrow keys move through a radiogroup and choose as they go. */
export function arrowTo(
  e: React.KeyboardEvent<HTMLButtonElement>,
  i: number,
  options: readonly Option[],
  onChange: (id: string) => void,
) {
  const dir =
    e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
  if (!dir) return;
  e.preventDefault();
  const n = (i + dir + options.length) % options.length;
  onChange(options[n].id);
  e.currentTarget
    .closest('[role="radiogroup"]')
    ?.querySelectorAll<HTMLElement>('[role="radio"]')
    [n]?.focus();
}
