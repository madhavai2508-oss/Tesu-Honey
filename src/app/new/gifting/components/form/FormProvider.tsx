"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { LeadSource } from "../../lead-types";
import { emit } from "../../gifting-events";

/**
 * ─────────────────────────────────────────────────────────────
 *  ONE FORM, OPENED FROM EVERYWHERE
 * ─────────────────────────────────────────────────────────────
 *  Seven CTAs on this page open the requirement form, and the
 *  blueprint requires that they all open the SAME one. A second form
 *  would be a second place for a lead to be lost, and a second set of
 *  validation rules to drift.
 *
 *  So the form is mounted once at the page root and opened through
 *  this context. What each CTA contributes is its `source`, which is
 *  stored on the lead and feeds the routing rules — "Help Me Choose
 *  the Right Format" is a different intent from the hero button, and
 *  the sales team should be able to see which one arrived.
 * ─────────────────────────────────────────────────────────────
 */

type FormContextValue = {
  open: boolean;
  source: LeadSource;
  /** Campaign parameters captured from the landing URL. */
  campaign: Record<string, string>;
  openForm: (source: LeadSource) => void;
  closeForm: () => void;
};

const FormContext = createContext<FormContextValue | null>(null);

/**
 * Where the campaign parameters are kept between the landing URL and
 * the form submission.
 *
 * They have to survive: the visitor scrolling for two minutes, opening
 * and abandoning the form once, and any in-page navigation that
 * rewrites the query string. Reading `location.search` again at submit
 * time is not enough — by then it may be gone. `sessionStorage`
 * outlives all of that and dies with the tab, which is the right
 * lifetime for a single visit.
 */
const CAMPAIGN_KEY = "dihat.gifting.campaign";

/** Parameters worth carrying into the lead record. */
const CAMPAIGN_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "event",
  "ref",
  "qr",
];

function readCampaign(): Record<string, string> {
  if (typeof window === "undefined") return {};

  const found: Record<string, string> = {};
  try {
    const params = new URLSearchParams(window.location.search);
    for (const key of CAMPAIGN_PARAMS) {
      const value = params.get(key);
      if (value) found[key] = value.slice(0, 120);
    }

    if (Object.keys(found).length > 0) {
      sessionStorage.setItem(CAMPAIGN_KEY, JSON.stringify(found));
      return found;
    }

    const stored = sessionStorage.getItem(CAMPAIGN_KEY);
    return stored ? (JSON.parse(stored) as Record<string, string>) : {};
  } catch {
    /* Private mode, or storage blocked. The page still works; the lead
       simply arrives without a campaign attribution. */
    return found;
  }
}

export function GiftingFormProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<LeadSource>("hero");
  const [campaign, setCampaign] = useState<Record<string, string>>({});
  /* The button that opened the form. It gets focus back on close, so a
     keyboard or screen-reader visitor resumes where they were. Taken at
     the click: by the time an effect runs, the form has moved focus. */
  const openerRef = useRef<HTMLElement | null>(null);

  /* Read once on mount rather than during render — `location` does not
     exist on the server, and the value never changes within a visit. */
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only URL and sessionStorage; read once on mount
    setCampaign(readCampaign());
  }, []);

  const openForm = useCallback((next: LeadSource) => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSource(next);
    setOpen(true);
    emit("corporate_hero_cta_click", { source: next });
  }, []);

  const closeForm = useCallback(() => setOpen(false), []);

  /**
   * The page must not scroll behind the full-screen sheet. On iOS a
   * plain `overflow: hidden` on <body> is ignored by the touch layer,
   * so the position of the page is pinned and restored — otherwise
   * closing the form drops the visitor back at the top of a nineteen
   * section page.
   */
  useEffect(() => {
    if (!open) return;

    const y = window.scrollY;
    const body = document.body;
    const prev = {
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
      overflow: body.style.overflow,
    };

    body.style.position = "fixed";
    body.style.top = `-${y}px`;
    body.style.width = "100%";
    body.style.overflow = "hidden";

    return () => {
      body.style.position = prev.position;
      body.style.top = prev.top;
      body.style.width = prev.width;
      body.style.overflow = prev.overflow;
      window.scrollTo(0, y);
      openerRef.current?.focus({ preventScroll: true });
    };
  }, [open]);

  const value = useMemo(
    () => ({ open, source, campaign, openForm, closeForm }),
    [open, source, campaign, openForm, closeForm],
  );

  return <FormContext.Provider value={value}>{children}</FormContext.Provider>;
}

export function useGiftingForm(): FormContextValue {
  const ctx = useContext(FormContext);
  if (!ctx) {
    throw new Error("useGiftingForm must be used inside <GiftingFormProvider>");
  }
  return ctx;
}
