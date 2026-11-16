import Link from "next/link";

/**
 * Turns `[label](/path)` in a guide's text into a real link. Nothing else is
 * interpreted: any other character is printed as text, so a stray "<" or "&"
 * in an article can never become markup.
 */
export function Inline({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
        return m ? (
          <Link key={i} href={m[2]}>
            {m[1]}
          </Link>
        ) : (
          part
        );
      })}
    </>
  );
}
