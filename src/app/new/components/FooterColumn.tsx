/**
 * Footer ka ek link column — heading + links.
 * Shop / Company / Help teeno isi se bante hain.
 */
export function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: readonly { label: string; href: string }[];
}) {
  return (
    <div style={{ fontFamily: "var(--dn-font-display)" }}>
      <p
        className="lowercase"
        style={{ fontSize: "clamp(11px, 0.86vw, 13px)", fontWeight: 600, color: "var(--dn-ink)" }}
      >
        {title}
      </p>
      <ul className="mt-[10px] space-y-[7px]">
        {links.map((l) => (
          <li key={l.label}>
            <a
              href={l.href}
              className="dn-foot-link lowercase"
              style={{ fontSize: "clamp(10.5px, 0.8vw, 12px)", color: "var(--dn-ink-muted)" }}
            >
              {l.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
