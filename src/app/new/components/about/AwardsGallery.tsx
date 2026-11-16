"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

import { Stagger } from "../motion/Stagger";
import type { Award, AwardCategory } from "../../our-inspiration/profile-content";

const MEDAL = (
  <svg viewBox="0 0 48 48" width="56" height="56" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
    <circle cx="24" cy="20" r="11" />
    <path d="m18 30-3 14 9-5 9 5-3-14" />
    <path d="m24 14 2.2 4.4 4.8.7-3.5 3.4.8 4.8L24 25l-4.3 2.3.8-4.8L17 19.1l4.8-.7z" />
  </svg>
);

/**
 * The awards: category chips, a grid of cards, and a dialog with the full
 * story of whichever card is clicked.
 *
 * The whole card is clickable through its title button (its `::after`
 * covers the card), so a keyboard or screen-reader user gets one real
 * button per award instead of a clickable div. The dialog is the native
 * `<dialog>`: it traps focus, closes on Escape, returns focus to the card,
 * and sits above the page without any z-index work. Only the page behind
 * it needs help not to scroll.
 */
export function AwardsGallery({
  items,
  categories,
}: {
  items: Award[];
  categories: { id: AwardCategory; label: string }[];
}) {
  const [filter, setFilter] = useState<AwardCategory | "all">("all");
  const [open, setOpen] = useState<Award | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const shown = filter === "all" ? items : items.filter((a) => a.category === filter);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <div className="ab-filter" role="group" aria-label="Filter awards by category">
        {[{ id: "all" as const, label: "All" }, ...categories].map((c) => (
          <button
            key={c.id}
            type="button"
            className="sx-chip"
            aria-pressed={filter === c.id}
            onClick={() => setFilter(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <Stagger key={filter} as="ul" className="ab-awards" gap={0.06}>
        {shown.map((a) => (
          <li key={a.title + a.year} className="ab-award">
            <div className="ab-award__img">
              {a.image ? (
                <Image
                  src={a.image}
                  alt=""
                  fill
                  sizes="(min-width: 1000px) 30vw, (min-width: 640px) 45vw, 100vw"
                />
              ) : (
                <div className="ab-ph" aria-hidden>
                  {MEDAL}
                </div>
              )}
              <span className="ab-award__chip">{a.year}</span>
            </div>
            <h3 className="ab-h3">
              <button type="button" className="ab-award__open" aria-haspopup="dialog" onClick={() => setOpen(a)}>
                {a.title}
              </button>
            </h3>
            <p className="ab-award__by">{a.by}</p>
            <p className="ab-copy">{a.copy}</p>
            <p className="ab-award__who">Recipient — {a.recipient}</p>
          </li>
        ))}
      </Stagger>

      <dialog
        ref={dialog}
        className="ab-dialog"
        aria-labelledby="ab-dialog-title"
        onClose={() => setOpen(null)}
        onClick={(e) => {
          // A click on the dim area is a click on the dialog element itself
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        {open && (
          <div className="ab-dialog__panel">
            <button type="button" className="ab-dialog__x" aria-label="Close" onClick={() => dialog.current?.close()}>
              ×
            </button>
            <div className="ab-dialog__img">
              {open.image && (
                <Image src={open.image} alt={`${open.title}, ${open.year}`} fill sizes="(min-width: 800px) 420px, 90vw" />
              )}
            </div>
            <div className="ab-dialog__text">
              <p className="ab-dialog__year">{open.year}</p>
              <h3 id="ab-dialog-title" className="sx-title ab-dialog__title">
                {open.title}
              </h3>
              <p className="ab-award__by">{open.by}</p>
              <p className="ab-copy ab-dialog__copy">{open.copy}</p>
              <p className="ab-award__who">Recipient — {open.recipient}</p>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
