import { notFound } from "next/navigation";

import { GIFTING_LEADS_ENABLED } from "./lead-labels";
import { GiftingLeadsList } from "./leads-list";

/**
 * The corporate gifting inbox.
 *
 * A server component only so the flag can answer with a real 404: while
 * `NEXT_PUBLIC_ADMIN_GIFTING_LEADS` is not "1" the route does not exist, on
 * dihat.in or anywhere else. Everything on screen lives in `leads-list.tsx`.
 */
export default function AdminGiftingLeadsPage() {
  if (!GIFTING_LEADS_ENABLED) notFound();

  return <GiftingLeadsList />;
}
