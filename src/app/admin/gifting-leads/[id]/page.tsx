import { notFound } from "next/navigation";

import { GIFTING_LEADS_ENABLED } from "../lead-labels";
import { GiftingLeadDetail } from "./lead-detail";

/** One gifting lead. Behind the same flag as the inbox — see `../page.tsx`. */
export default function AdminGiftingLeadPage() {
  if (!GIFTING_LEADS_ENABLED) notFound();

  return <GiftingLeadDetail />;
}
