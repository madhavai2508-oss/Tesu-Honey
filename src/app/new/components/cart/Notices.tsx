import { Info } from "lucide-react";

/**
 * What the server changed in the cart — "Multifloral sold out and was
 * removed". Shown at the top of the cart and of checkout so a cart never
 * changes silently under the buyer. Styles: `.sx-notice` in `cart.css`.
 */
export function Notices({ notices }: { notices: string[] }) {
  if (notices.length === 0) return null;
  return (
    <ul className="sx-notice" role="status">
      {notices.map((notice) => (
        <li key={notice}>
          <Info size={18} strokeWidth={1.8} aria-hidden />
          {notice}
        </li>
      ))}
    </ul>
  );
}
