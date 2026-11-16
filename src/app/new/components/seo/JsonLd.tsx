/**
 * Structured data for search engines, as one <script type="application/ld+json">.
 *
 * `<` is escaped so that a value containing "</script>" (a product name typed
 * in the admin, say) can never close the tag early and inject markup.
 * Rendered on the server: the data is in the HTML Google first fetches, with
 * no JavaScript needed.
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
