"use client";

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { AlertCircle, ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/format";
import { useTone } from "./tone";

export function controlClass(tone: "light" | "dark", invalid?: boolean) {
  return cn(
    "w-full rounded-ctl text-[15px] leading-6 transition-[border-color,box-shadow,background-color] duration-150 outline-none placeholder:opacity-100",
    "focus-visible:outline-none focus:outline-none",
    tone === "light"
      ? "bg-white text-ink border border-[var(--line-light)] placeholder:text-ink-soft/60 hover:border-[var(--line-light-hover)] focus:border-lav-deco focus:shadow-[0_0_0_3px_rgba(168,163,227,0.35)]"
      : "bg-surface-2 text-lav-clara border border-[var(--line)] placeholder:text-lav-suave/50 hover:border-[var(--line-hover)] focus:border-lav-deco focus:shadow-[0_0_0_3px_rgba(168,163,227,0.25)]",
    invalid &&
      (tone === "light"
        ? "border-erro-ink/70 hover:border-erro-ink focus:border-erro-ink focus:shadow-[0_0_0_3px_rgba(217,58,76,0.18)]"
        : "border-erro/70 hover:border-erro focus:border-erro focus:shadow-[0_0_0_3px_rgba(255,107,122,0.2)]"),
  );
}

interface FieldProps {
  label?: ReactNode;
  error?: string;
  hint?: ReactNode;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
  optional?: boolean;
}

export function Field({ label, error, hint, htmlFor, className, children, optional }: FieldProps) {
  const tone = useTone();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <label htmlFor={htmlFor} className={cn("text-[14px] font-medium leading-5", tone === "light" ? "text-ink" : "text-lav-clara")}>
          {label}
          {optional && <span className={cn("ml-1 font-normal", tone === "light" ? "text-ink-soft" : "text-lav-suave/70")}>(opcional)</span>}
        </label>
      )}
      <div key={error ? `e-${error}` : "ok"} className={error ? "animate-shake" : undefined}>
        {children}
      </div>
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p
            id={htmlFor ? `${htmlFor}-error` : undefined}
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.16 }}
            className={cn("flex items-start gap-1.5 t-caption", tone === "light" ? "text-erro-ink" : "text-erro")}
          >
            <AlertCircle className="mt-[2px] h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden />
            {error}
          </motion.p>
        ) : hint ? (
          <p className={cn("t-caption", tone === "light" ? "text-ink-soft" : "text-lav-suave/70")}>{hint}</p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, invalid, leading, trailing, id, ...rest },
  ref,
) {
  const tone = useTone();
  return (
    <div className="relative">
      {leading && (
        <span className={cn("pointer-events-none absolute inset-y-0 left-3 flex items-center", tone === "light" ? "text-ink-soft" : "text-lav-suave")}>
          {leading}
        </span>
      )}
      <input
        ref={ref}
        id={id}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid && id ? `${id}-error` : undefined}
        className={cn(controlClass(tone, invalid), "h-11 px-3.5", leading && "pl-10", trailing && "pr-11", className)}
        {...rest}
      />
      {trailing && <span className="absolute inset-y-0 right-1.5 flex items-center">{trailing}</span>}
    </div>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  function Textarea({ className, invalid, ...rest }, ref) {
    const tone = useTone();
    return <textarea ref={ref} className={cn(controlClass(tone, invalid), "min-h-[88px] px-3.5 py-2.5", className)} {...rest} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(
  function Select({ className, invalid, children, ...rest }, ref) {
    const tone = useTone();
    return (
      <div className="relative">
        <select ref={ref} className={cn(controlClass(tone, invalid), "h-11 appearance-none pl-3.5 pr-10", className)} {...rest}>
          {children}
        </select>
        <ChevronDown
          className={cn("pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2", tone === "light" ? "text-ink-soft" : "text-lav-suave")}
          strokeWidth={1.75}
          aria-hidden
        />
      </div>
    );
  },
);

export function useFieldId(prefix: string) {
  return `${prefix}-${useId().replace(/:/g, "")}`;
}

/** Checkbox com check desenhado (animado) */
export function Checkbox({
  checked,
  onChange,
  label,
  id,
  className,
  invalid,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: ReactNode;
  id?: string;
  className?: string;
  invalid?: boolean;
}) {
  const tone = useTone();
  const autoId = useId();
  const cid = id ?? autoId;
  return (
    <label htmlFor={cid} className={cn("inline-flex cursor-pointer items-start gap-2.5 select-none", className)}>
      <span className="relative mt-[3px] inline-flex">
        <input
          id={cid}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer absolute inset-0 h-[18px] w-[18px] cursor-pointer opacity-0"
        />
        <span
          aria-hidden
          className={cn(
            "flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border transition-colors duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
            checked
              ? tone === "light"
                ? "border-brand-solid bg-brand-solid"
                : "border-lav-deco bg-lav-deco"
              : tone === "light"
                ? invalid ? "border-erro-ink bg-white" : "border-indigo/35 bg-white"
                : invalid ? "border-erro bg-surface-2" : "border-lav-deco/45 bg-surface-2",
          )}
        >
          <svg viewBox="0 0 16 16" className="h-3 w-3">
            <motion.path
              d="M3.5 8.5l3 3 6-7"
              fill="none"
              stroke={tone === "light" ? "var(--brand-solid-contrast)" : "#0A0B1E"}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={false}
              animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            />
          </svg>
        </span>
      </span>
      {label && <span className={cn("text-[14px] leading-6", tone === "light" ? "text-ink" : "text-lav-suave")}>{label}</span>}
    </label>
  );
}
