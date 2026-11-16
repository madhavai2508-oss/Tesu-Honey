import { SiteHeader } from "./nav/SiteHeader";

/**
 * The header of every inner page: the one shared bar in `nav/SiteHeader`.
 * The name is kept because the cart, orders, story, guide and info pages import it.
 */
export function Nav() {
  return <SiteHeader />;
}
