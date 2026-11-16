import type { Metadata } from "next";

import { Nav } from "../components/Nav";
import { SiteFooter } from "../components/footer/SiteFooter";
import { OrderConfirmed } from "../components/orders/OrderConfirmed";

export const metadata: Metadata = {
  title: "Order confirmed",
  robots: { index: false },
};

/**
 * Where the buyer lands after paying.
 *
 * `ref` is the order number (what they quote to us), `id` the order's
 * public id (what the bill and the recap are fetched with). Both arrive in
 * the URL because right after paying the buyer is usually not signed in, so
 * the address is all this page has to go on.
 *
 * This page must never fail: the recap is optional and silently absent if
 * the lookup does not work, and a missing `ref` or `id` just means fewer
 * buttons.
 */
export default async function OrderConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; id?: string }>;
}) {
  const { ref, id } = await searchParams;

  return (
    <>
      <Nav />
      <OrderConfirmed orderNumber={ref} publicId={id} />
      <SiteFooter />
    </>
  );
}
