"use client";

import { useEffect } from "react";
import { useGiftingForm } from "./form/FormProvider";

/**
 * Opens the corporate enquiry form on arrival when the link says `?plan=1`. The Gifting page's
 * "Plan a gift" pop-up sends a corporate choice here, so the visitor lands with the form already
 * open instead of having to press a second button. The parameter is removed from the address bar
 * once used, so a refresh does not reopen it.
 */
export function PlanAutoOpen() {
  const { openForm } = useGiftingForm();

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("plan") !== "1") return;
    url.searchParams.delete("plan");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    openForm("hero");
  }, [openForm]);

  return null;
}
