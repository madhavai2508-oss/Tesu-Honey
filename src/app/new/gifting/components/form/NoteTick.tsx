/**
 * The mark beside a line of the plan note (the rail beside the gift form).
 *
 * Not a circle: an empty circle looks like a radio button or a required step. An unanswered line
 * shows a short dashed "to be filled" stroke; once answered, a hand-drawn gold tick draws itself in
 * over it. Pure SVG + CSS (`.gs-tick` in gifting-popup.css), so it needs no icon library and respects
 * reduced motion.
 */
export function NoteTick({ done }: { done: boolean }) {
  return (
    <svg className={`gs-tick${done ? " is-done" : ""}`} viewBox="0 0 16 16" width="16" height="16" aria-hidden focusable="false">
      <path className="gs-tick__blank" d="M3 8.5h10" pathLength={1} />
      <path className="gs-tick__check" d="M2.6 8.6 6.3 12.2 13.4 3.8" pathLength={1} />
    </svg>
  );
}
