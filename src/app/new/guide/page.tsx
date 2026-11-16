/**
 * The old address of the honey guide. The guide and "Our honeys" are one page now, `/honey`, so this
 * serves the same page (a re-export, NOT a redirect: browsers cache redirects for good). Its canonical
 * address is /honey. The articles stay at /guide/<slug>.
 */
export { default, metadata } from "../honey/page";
