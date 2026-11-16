"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** The same keys the corporate page's campaign ribbon reads (EventRibbon). */
const CAMPAIGN_KEYS = ["utm_source", "utm_campaign", "event", "qr", "ref"];

/**
 * Printed QR codes and campaign links point at `/gifting?utm_...` and were made for the corporate
 * gifting page. They keep working: a visit that carries a campaign parameter is sent on to
 * `/gifting/corporate`, query and all, so the ribbon, the tracking and the enquiry flow are unchanged.
 * It is a client-side `replace`, not an HTTP redirect, so no browser caches it.
 */
export function CampaignRedirect() {
  const router = useRouter();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (CAMPAIGN_KEYS.some((k) => params.get(k))) {
      router.replace(`/gifting/corporate${window.location.search}`);
    }
  }, [router]);

  return null;
}
