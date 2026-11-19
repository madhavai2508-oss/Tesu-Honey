import Link from "next/link";
import type { ReactNode } from "react";

/**
 * A blog post's body. Plain text with four markers, nothing else:
 *   blank line   new paragraph          ## text   heading
 *   ![alt](url)  picture (own line)     [text](url)  link
 * It is turned into React elements, never into HTML, so a post cannot inject a script. A picture or
 * link address must be https/http or a /path on this site; anything else is shown as plain text.
 * The same address rule runs on the API (BlogRules.IsSafeUrl) when a post is saved.
 */
export function safeUrl(url: string | null | undefined): string | null {
  const u = (url ?? "").trim();
  if (!u) return null;
  if (u.startsWith("/") && !u.startsWith("//")) return u;
  return /^https?:\/\/[^\s]+$/i.test(u) ? u : null;
}

const INLINE = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const PICTURE = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const href = safeUrl(m[2]);
    if (!href) out.push(m[1]);
    else if (href.startsWith("/")) out.push(<Link key={m.index} href={href}>{m[1]}</Link>);
    else out.push(<a key={m.index} href={href} target="_blank" rel="noopener noreferrer">{m[1]}</a>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/**
 * `cover` is the post's cover picture, already shown beside the title. A picture in the text with the same address
 * is skipped, so one photo is never shown twice (the same photo always has the same address: see S3BlogImageStore.KeyFor).
 */
export function BlogBody({ body, cover }: { body: string; cover?: string | null }) {
  const blocks = body.replace(/\r\n/g, "\n").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="dn-blog__prose dn-info__prose">
      {blocks.map((block, i) => {
        if (block.startsWith("## ")) return <h2 key={i}>{block.slice(3).trim()}</h2>;
        const pic = PICTURE.exec(block);
        if (pic) {
          const src = safeUrl(pic[2]);
          return src && src !== cover ? (
            <figure key={i}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the host of an admin-pasted picture is not known ahead of time */}
              <img src={src} alt={pic[1]} loading="lazy" />
              {pic[1] ? <figcaption>{pic[1]}</figcaption> : null}
            </figure>
          ) : null;
        }
        return (
          <p key={i}>
            {block.split("\n").flatMap((line, j) => (j ? [<br key={`b${j}`} />, ...inline(line)] : inline(line)))}
          </p>
        );
      })}
    </div>
  );
}
