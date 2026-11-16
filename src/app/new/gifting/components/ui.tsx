import type { Headline, Photo } from "../gifting-content";

/**
 * ─────────────────────────────────────────────────────────────
 *  SHARED PRIMITIVES FOR THE CORPORATE GIFTING PAGE
 * ─────────────────────────────────────────────────────────────
 *  The page borrows dihat.in's own type system: Cormorant Garamond
 *  headlines with an italic olive accent and a short rule beneath,
 *  tracked General Sans eyebrows, Cormorant captions. These helpers are
 *  that system, so seven sections read as one site.
 * ─────────────────────────────────────────────────────────────
 */

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="dg-eyebrow">{children}</p>;
}

/**
 * "Dihat *brings it home.*" — a plain lead and an italic accent.
 *
 * The space between them is real text, so a screen reader or a copy-paste
 * reads one sentence, not "moment.Dihat".
 */
export function HeadlineText({ headline }: { headline: Headline }) {
  return (
    <>
      {headline.lead}{" "}
      <em className={`dg-accent${headline.break ? " dg-accent--break" : ""}`}>{headline.accent}</em>
    </>
  );
}

/**
 * Eyebrow, headline and the short olive rule — the opening of every section.
 *
 * `chapter` numbers the story ("01" … "07") beside the eyebrow. It is a
 * visual waymark only, so it is hidden from screen readers, which already
 * move through the page heading by heading.
 */
export function SectionHead({
  eyebrow,
  headline,
  id,
  chapter,
  as: As = "h2",
  className = "",
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- see the prop note
  reveal = true,
}: {
  eyebrow?: string;
  headline: Headline;
  id?: string;
  chapter?: string;
  as?: "h1" | "h2";
  className?: string;
  /** Kept for callers; section heads are animated by `GiftingMotion` (headline
      lines, eyebrow and rule), so the plain fade-in is no longer applied here. */
  reveal?: boolean;
}) {
  return (
    <header className={className}>
      {eyebrow ? (
        <p className="dg-eyebrow">
          {chapter ? (
            <span className="dg-chapter" aria-hidden="true">
              {chapter}
            </span>
          ) : null}
          {eyebrow}
        </p>
      ) : null}
      <As id={id} className={As === "h1" ? "dg-h1" : "dg-h2"}>
        <HeadlineText headline={headline} />
      </As>
      <span className="dg-rule" aria-hidden="true" />
    </header>
  );
}

/* ═══════════════ REVIEW MARKERS ═══════════════ */

/**
 * Placeholders, asset notes and review flags render in development only.
 *
 * The team must SEE every gap while building, and a production build must
 * never show a dashed "Asset required" box to a buyer.
 */
export const SHOW_REVIEW_MARKERS = process.env.NODE_ENV !== "production";

/**
 * A photograph the page needs and the project does not have.
 *
 * The blueprint forbids generated or stock apiary, founder and processing
 * imagery, so this names the asset instead of faking it. `ratio` keeps
 * the final layout, so the development page shows the real composition.
 */
export function AssetPlaceholder({ photo, ratio = "4 / 3" }: { photo: Photo; ratio?: string }) {
  if (!SHOW_REVIEW_MARKERS) return null;
  return (
    <div className="dg-ph" style={{ aspectRatio: ratio }} role="img" aria-label={`Placeholder: ${photo.need ?? photo.id}`}>
      <span className="dg-ph__tag">{photo.id} · Needed</span>
      {photo.need ? <span className="dg-ph__note">{photo.need}</span> : null}
    </div>
  );
}

/** A development-only warning pinned to an image that is in use but not final. */
export function ReviewFlag({ children }: { children?: React.ReactNode }) {
  if (!SHOW_REVIEW_MARKERS || !children) return null;
  return <span className="dg-flag">{children}</span>;
}

/** A real asset is in place, but not yet the one the wireframe specifies. */
export function AssetNote({ children }: { children: React.ReactNode }) {
  if (!SHOW_REVIEW_MARKERS) return null;
  return <p className="dg-assetnote">{children}</p>;
}

/**
 * Marks a statement that is approved in principle but still carries an
 * open verification. Rendered inline beside the claim so it cannot be
 * published by accident.
 */
export function ClaimFlag({ label }: { label: string }) {
  if (!SHOW_REVIEW_MARKERS) return null;
  return <span className="dg-claimflag">{label}</span>;
}
