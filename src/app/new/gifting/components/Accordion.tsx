"use client";

import { useId, useState } from "react";
import { Plus } from "lucide-react";

/**
 * Used by the gift formats and the FAQs — the two places the blueprint
 * names an accordion as the right mobile pattern.
 *
 * It is a real <button> with `aria-expanded` and a controlled region,
 * not a div with a click handler: the blueprint requires
 * keyboard-operable controls, and a screen reader has to be told the
 * panel exists before it opens.
 *
 * More than one panel may be open at a time. A single-open accordion
 * closes the answer someone is still reading when they open the next
 * one, and on a phone that means scrolling back to find it again.
 *
 * Its own file, not part of `ui.tsx`, because it is the only primitive
 * that needs state. Keeping it separate lets `ui.tsx` stay a plain
 * module that server components can import constants from.
 */
export function Accordion({
  items,
  defaultOpen,
  onOpen,
}: {
  items: readonly { key: string; title: string; content: React.ReactNode }[];
  /** Index to open on first render — the first item, usually. */
  defaultOpen?: number;
  onOpen?: (key: string) => void;
}) {
  const baseId = useId();
  const [open, setOpen] = useState<string[]>(
    defaultOpen !== undefined && items[defaultOpen] ? [items[defaultOpen].key] : [],
  );

  const toggle = (key: string) => {
    const isOpen = open.includes(key);
    /* Reported here, outside the state updater. React may run an updater
       twice in development, and an analytics call inside one would be
       counted twice. */
    if (!isOpen) onOpen?.(key);
    setOpen(isOpen ? open.filter((k) => k !== key) : [...open, key]);
  };

  return (
    <div className="dg-acc">
      {items.map((item) => {
        const isOpen = open.includes(item.key);
        const panelId = `${baseId}-${item.key}`;

        return (
          <div key={item.key} className="dg-acc__item">
            <h3>
              <button
                type="button"
                className="dg-acc__btn"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(item.key)}
              >
                <span>{item.title}</span>
                <Plus size={18} strokeWidth={1.4} className="dg-acc__icon" aria-hidden />
              </button>
            </h3>

            <div id={panelId} className="dg-acc__panel" hidden={!isOpen}>
              {item.content}
            </div>
          </div>
        );
      })}
    </div>
  );
}
