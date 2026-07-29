import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type SectionTheme = "white" | "bright" | "tint";
type SectionHeight = "small" | "medium" | "large" | "auto";

const themeClass: Record<SectionTheme, string> = {
  white: "theme-white",
  bright: "theme-bright",
  tint: "theme-tint",
};

/** Hester ke section heights — vmax isliye ki spacing screen ke saath scale ho */
const heightClass: Record<SectionHeight, string> = {
  large: "min-h-screen py-[10vmax]",
  medium: "py-[6.6vmax]",
  small: "py-[3.3vmax]",
  auto: "",
};

export function Container({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[var(--page-max)] px-[var(--page-pad)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Section({
  children,
  theme = "white",
  height = "medium",
  hasMedia = false,
  className,
  id,
}: {
  children: ReactNode;
  theme?: SectionTheme;
  height?: SectionHeight;
  /** True tab jab section ke peeche photo ho — background transparent ho jaata hai */
  hasMedia?: boolean;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={cn(
        "relative w-full",
        themeClass[theme],
        hasMedia && "has-media",
        heightClass[height],
        className,
      )}
    >
      {children}
    </section>
  );
}
