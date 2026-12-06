"use client";

import Link from "next/link";
import { forwardRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/format";
import { useTone } from "./tone";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "dark" | "danger";
type Size = "sm" | "md" | "lg" | "icon" | "icon-sm";

const base =
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-ctl t-btn transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2";

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-[14px]",
  md: "h-11 px-5",
  lg: "h-12 px-6",
  icon: "h-10 w-10",
  "icon-sm": "h-8 w-8 rounded-[8px]",
};

function variantClass(v: ButtonVariant, tone: "light" | "dark") {
  switch (v) {
    // Coral: SÓ no CTA principal da tela. Texto sempre #0A0B1E.
    case "primary":
      return "bg-coral text-ink hover:bg-coral-hover active:bg-coral-press";
    case "dark":
      return "bg-ink text-lav-clara hover:bg-surface-1 shadow-[var(--shadow-soft-md)]";
    case "danger":
      return tone === "light"
        ? "bg-erro-ink text-white hover:bg-[#c42f41]"
        : "bg-erro text-ink hover:bg-[#ff8592]";
    case "ghost":
      return tone === "light"
        ? "text-indigo hover:bg-indigo/[0.07]"
        : "text-lav-suave hover:bg-surface-2 hover:text-lav-clara";
    case "secondary":
    default:
      return tone === "light"
        ? "bg-white text-ink border border-[var(--line-light)] hover:border-[var(--line-light-hover)] hover:bg-[#f7f8ff]"
        : "bg-transparent text-lav-clara border border-lav-deco/40 hover:border-lav-deco/70 hover:bg-surface-2";
  }
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  href?: string;
  external?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, icon, href, external, className, children, disabled, ...rest },
  ref,
) {
  const tone = useTone();
  const cls = cn(base, sizes[size], variantClass(variant, tone), className);
  const content = (
    <>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden /> : icon}
      {children}
    </>
  );
  if (href) {
    const anchorProps = rest as unknown as AnchorHTMLAttributes<HTMLAnchorElement>;
    return external ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls} {...anchorProps}>
        {content}
      </a>
    ) : (
      <Link href={href} className={cls} {...anchorProps}>
        {content}
      </Link>
    );
  }
  return (
    <button ref={ref} className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {content}
    </button>
  );
});
