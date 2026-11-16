"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import gsap from "gsap";
import Link from "next/link";
import { ArrowRight, CalendarDays, Check, MessageCircle, Phone } from "lucide-react";
import { callbackConfirmed, formChrome, planAnother as planAnotherCopy, routeA, routeB } from "../../form-content";
import { emit } from "../../gifting-events";
import { externalRoutes, whatsappLink } from "../../lead-routing";
import { normaliseIndianMobile, type LeadDraft } from "../../lead-types";
import { ClaimFlag, HeadlineText, SHOW_REVIEW_MARKERS } from "../ui";
import { dateText, giftText, quantityText, recipientsText, requirementsText } from "./form-summary";
import { giftTypeById } from "../../gift-types";

/**
 * ─────────────────────────────────────────────────────────────
 *  AFTER SUBMISSION — ROUTE A OR ROUTE B
 * ─────────────────────────────────────────────────────────────
 *  By the time this renders the lead is already stored. That ordering
 *  is the blueprint's hardest rule for this flow: WhatsApp and the
 *  calendar are external, and anything that routes there BEFORE saving
 *  turns every abandoned chat into a lead nobody knows existed.
 *
 *  Route A  strategic → "Choose a Consultation Time" / "Let the Dihat team call me"
 *  Route B  standard  → "Continue on WhatsApp" / "Explore Standard Gift Packs"
 *
 *  THE SCREEN. The gift itself, then the confirmation, then what was
 *  asked for — so the visitor can see the requirement landed as they
 *  meant it — then the next step. The reference is the lead's opaque id,
 *  shortened; the same characters travel in the WhatsApp message, so the
 *  team can match a chat to its lead.
 *
 *  UNCONFIGURED DESTINATIONS. A button to an unset URL is not rendered
 *  in production — the fallback action takes its place — and in
 *  development it shows disabled with a flag, so the gap is visible.
 * ─────────────────────────────────────────────────────────────
 */

export type SubmitResult = {
  id: string;
  route: "A" | "B";
  tier: "strategic" | "standard";
  /** This number already booked for two gift boxes today: offer a call, not the calendar. */
  slotLimitReached?: boolean;
};

const GIFT_IMAGE = "/images/gifting/diwali/tmba.webp";

/** Records what the visitor chose next against the stored lead. */
function recordAction(id: string, action: "consultation_start" | "callback" | "whatsapp") {
  /* Fire-and-forget. The lead exists already; this only annotates it, and
     a failure here must never block the visitor from the next step. */
  fetch("/api/gifting-lead", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, action }),
    keepalive: true,
  }).catch(() => {});
}

/** "4921265A" — short enough to read out, long enough to be unique in a season. */
const shortRef = (id: string) => id.replace(/-/g, "").slice(0, 8).toUpperCase();

export function SuccessPanel({
  result,
  draft,
  headingRef,
  titleId,
  onPlanAnother,
}: {
  result: SubmitResult;
  draft: LeadDraft;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  titleId: string;
  onPlanAnother: () => void;
}) {
  const [callback, setCallback] = useState(false);
  /* Set once the calendar has been opened and the visitor came back to
     this tab — the "abandoned calendar" state. */
  const [returnedFromCalendar, setReturnedFromCalendar] = useState(false);
  const [calendarOpened, setCalendarOpened] = useState(false);

  /**
   * ABANDONED CALENDAR.
   *
   * The calendar opens in a new tab. If the visitor returns here without
   * the page being told a meeting was booked, they either booked or gave
   * up — this page cannot tell which. So on return the callback option is
   * promoted to the primary action: the right next step for someone who
   * gave up, and harmless for someone who booked.
   */
  useEffect(() => {
    if (!calendarOpened) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") setReturnedFromCalendar(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [calendarOpened]);

  const chooseCallback = () => {
    emit("advisor_callback_select", { route: result.route });
    recordAction(result.id, "callback");
    setCallback(true);
  };

  const ref = shortRef(result.id);
  const copy = callback ? callbackConfirmed : result.route === "A" ? routeA : routeB;

  /* The one celebratory moment in the whole form: when the tick lands, a
     few honey-coloured dots leave it. Short, once, and skipped entirely
     with reduced motion. */
  const gift = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = gift.current;
    const mark = box?.querySelector<HTMLElement>(".dg-success__mark");
    if (!box || !mark || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const colours = ["#c8a24b", "#34360e", "#2e4a35", "#b25e3c"];
    const cx = mark.offsetLeft + mark.offsetWidth / 2;
    const cy = mark.offsetTop + mark.offsetHeight / 2;
    const dots: HTMLElement[] = [];

    for (let i = 0; i < 14; i++) {
      const dot = document.createElement("span");
      dot.className = "dg-success__dot";
      dot.style.left = `${cx}px`;
      dot.style.top = `${cy}px`;
      dot.style.background = colours[i % colours.length];
      box.appendChild(dot);
      dots.push(dot);

      const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
      const reach = 46 + Math.random() * 40;
      gsap.fromTo(
        dot,
        { x: 0, y: 0, scale: 0.2, opacity: 1 },
        {
          x: Math.cos(angle) * reach,
          y: Math.sin(angle) * reach,
          scale: 1,
          opacity: 0,
          duration: 0.85 + Math.random() * 0.3,
          delay: 0.45,
          ease: "power2.out",
          onComplete: () => dot.remove(),
        },
      );
    }

    return () => {
      gsap.killTweensOf(dots);
      dots.forEach((d) => d.remove());
    };
  }, []);

  return (
    <div className="dg-success">
      <figure ref={gift} className="dg-success__gift">
        <Image src={giftTypeById(draft.giftType)?.size.image ?? GIFT_IMAGE} alt="" width={900} height={900} sizes="(min-width: 720px) 156px, 34vw" className="dg-contain" />
        <span className="dg-success__mark" aria-hidden>
          <Check size={20} strokeWidth={2} />
        </span>
      </figure>

      <p className="dg-eyebrow dg-success__ref">
        {formChrome.reference} {ref}
      </p>
      <h2 id={titleId} ref={headingRef} tabIndex={-1} className="dg-success__heading">
        <HeadlineText headline={copy.heading} />
      </h2>
      <span className="dg-rule" aria-hidden />
      <p className="dg-success__body">{copy.body}</p>

      {callback ? null : (
        <>
          <Summary draft={draft} />
          {result.route === "A" ? (
            <RouteAActions
              id={result.id}
              draft={draft}
              slotLimitReached={Boolean(result.slotLimitReached)}
              promoteCallback={returnedFromCalendar}
              onCalendarOpen={() => setCalendarOpened(true)}
              onCallback={chooseCallback}
            />
          ) : (
            <RouteBActions id={result.id} reference={ref} gift={giftText(draft)} />
          )}
        </>
      )}

      {/* One box per request: the next one starts here, details carried over. */}
      <div className="dg-success__another">
        <button type="button" className="dg-another" onClick={onPlanAnother}>
          {planAnotherCopy.button}
          <ArrowRight size={14} strokeWidth={2} aria-hidden />
        </button>
        <p className="dg-small">{planAnotherCopy.hint}</p>
      </div>
    </div>
  );
}

/** What was asked for, as it was chosen. */
function Summary({ draft }: { draft: LeadDraft }) {
  const needs = requirementsText(draft);
  return (
    <dl className="dg-summary" aria-label={formChrome.recapTitle}>
      {giftText(draft) ? (
        <div className="dg-summary__gift">
          <dt className="sr-only">Gift box</dt>
          <dd>{giftText(draft)}</dd>
        </div>
      ) : null}
      <div className="dg-summary__lead">
        <dt className="sr-only">{formChrome.recapTitle}</dt>
        <dd>{quantityText(draft)}</dd>
      </div>
      <div>
        <dt>{formChrome.deliveryLabel}</dt>
        <dd>{dateText(draft)}</dd>
      </div>
      <div>
        <dt>{formChrome.forLabel}</dt>
        <dd>{recipientsText(draft)}</dd>
      </div>
      {needs ? (
        <div>
          <dt>{formChrome.needsLabel}</dt>
          <dd>{needs}</dd>
        </div>
      ) : null}
    </dl>
  );
}

/* ═══════════════ ROUTE A ═══════════════ */

/**
 * The Cal.com link, pre-filled.
 *
 * The buyer has just typed their name, company, number and (maybe) email;
 * asking again on the calendar is how bookings get abandoned. Cal.com fills
 * its booking questions from query parameters named after each question's
 * identifier, so the event's questions use the identifiers `company` and
 * `phone`.
 *
 * `metadata[leadRef]` travels through to the booking webhook untouched: it
 * is how the backend ties the meeting to this exact lead instead of guessing
 * by email. An empty or malformed calendar setting yields "" — no button.
 */
function bookingLink(base: string, id: string, draft: LeadDraft): string {
  if (!base) return "";
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    return "";
  }
  const put = (key: string, value: string) => {
    if (value) url.searchParams.set(key, value);
  };
  put("name", draft.name.trim());
  put("email", draft.email.trim());
  put("company", draft.company.trim());
  const mobile = normaliseIndianMobile(draft.phone);
  if (mobile.length === 10) put("phone", `+91${mobile}`);
  const gift = giftText(draft);
  if (gift) put("notes", `Gift box: ${gift}`);
  url.searchParams.set("metadata[leadRef]", id);
  return url.toString();
}

function RouteAActions({
  id,
  draft,
  slotLimitReached,
  promoteCallback,
  onCalendarOpen,
  onCallback,
}: {
  id: string;
  draft: LeadDraft;
  slotLimitReached: boolean;
  promoteCallback: boolean;
  onCalendarOpen: () => void;
  onCallback: () => void;
}) {
  const calendarUrl = bookingLink(externalRoutes.consultationCalendarUrl, id, draft);

  const meeting = (
    <p className="dg-success__meeting">
      <CalendarDays size={18} strokeWidth={1.5} aria-hidden />
      {routeA.meetingLabel}
    </p>
  );

  const callbackBtn = (primary: boolean) => (
    <button
      type="button"
      className={`dg-btn ${primary ? "dg-btn--primary" : "dg-btn--ghost"} dg-btn--block`}
      onClick={onCallback}
    >
      {primary ? <Phone size={16} strokeWidth={1.8} aria-hidden /> : null}
      {routeA.secondary}
    </button>
  );

  /* Two boxes already booked today from this number: no calendar, a call. */
  if (slotLimitReached) {
    return (
      <>
        <p className="dg-success__limit" role="status">
          {routeA.slotLimit}
        </p>
        <div className="dg-success__actions">{callbackBtn(true)}</div>
      </>
    );
  }

  /* No calendar configured. Production: the callback becomes the only,
     primary action. Development: show the calendar button disabled and
     flagged, so nobody mistakes the gap for a finished flow. */
  if (!calendarUrl) {
    return (
      <>
        {meeting}
        <div className="dg-success__actions">
          {SHOW_REVIEW_MARKERS ? (
            <button type="button" className="dg-btn dg-btn--primary dg-btn--block" disabled style={{ opacity: 0.5 }}>
              {routeA.primary}
            </button>
          ) : null}
          {callbackBtn(!SHOW_REVIEW_MARKERS)}
        </div>
        {SHOW_REVIEW_MARKERS ? (
          <p className="dg-small" style={{ marginTop: 8 }}>
            <ClaimFlag label="Calendar not configured — set NEXT_PUBLIC_GIFTING_CALENDAR_URL" />
          </p>
        ) : null}
      </>
    );
  }

  const calendarBtn = (primary: boolean) => (
    <a
      href={calendarUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={`dg-btn ${primary ? "dg-btn--primary" : "dg-btn--ghost"} dg-btn--block`}
      onClick={() => {
        /* The calendar is lazy by construction: it is a separate page,
           and nothing of it loads until this tap. */
        emit("consultation_start", { route: "A" });
        recordAction(id, "consultation_start");
        onCalendarOpen();
      }}
    >
      {routeA.primary}
      {primary ? (
        <span className="dg-btn__arrow" aria-hidden>
          <ArrowRight size={12} strokeWidth={2.2} />
        </span>
      ) : null}
    </a>
  );

  return (
    <>
      {meeting}
      <div className="dg-success__actions">
        {/* After an abandoned calendar, the order flips. */}
        {promoteCallback ? (
          <>
            {callbackBtn(true)}
            {calendarBtn(false)}
          </>
        ) : (
          <>
            {calendarBtn(true)}
            {callbackBtn(false)}
          </>
        )}
      </div>
    </>
  );
}

/* ═══════════════ ROUTE B ═══════════════ */

function RouteBActions({ id, reference, gift }: { id: string; reference: string; gift: string }) {
  /* The reference and the box travel — never a name or number in the URL. */
  const wa = whatsappLink(`Dihat corporate gifting requirement — ref ${reference}${gift ? ` — ${gift}` : ""}`);

  return (
    <>
      <div className="dg-success__actions">
        {wa ? (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            className="dg-btn dg-btn--primary dg-btn--block"
            onClick={() => {
              emit("whatsapp_continue", { route: "B" });
              recordAction(id, "whatsapp");
            }}
          >
            <MessageCircle size={17} strokeWidth={1.8} aria-hidden />
            {routeB.primary}
          </a>
        ) : SHOW_REVIEW_MARKERS ? (
          <button type="button" className="dg-btn dg-btn--primary dg-btn--block" disabled style={{ opacity: 0.5 }}>
            {routeB.primary}
          </button>
        ) : null}
        <Link
          href={routeB.secondaryHref}
          className="dg-btn dg-btn--ghost dg-btn--block"
          onClick={() => emit("standard_gifts_click", { from: "route_b" })}
        >
          {routeB.secondary}
        </Link>
      </div>
      {!wa && SHOW_REVIEW_MARKERS ? (
        <p className="dg-small" style={{ marginTop: 8 }}>
          <ClaimFlag label="WhatsApp not configured — set NEXT_PUBLIC_GIFTING_WHATSAPP" />
        </p>
      ) : null}
    </>
  );
}
