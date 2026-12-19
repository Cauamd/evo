"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useMounted } from "@/lib/useMounted";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/format";
import { ToneProvider } from "./tone";

const FOCUSABLE =
  'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Prende o foco dentro do container, fecha com Esc e devolve o foco ao sair */
export function useFocusTrap(open: boolean, ref: React.RefObject<HTMLElement | null>, onClose: () => void) {
  const closeRef = useRef(onClose);
  // atualiza depois da renderização (ler/escrever ref durante o render quebra a regra do React)
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const t = setTimeout(() => {
      const auto = el?.querySelector<HTMLElement>("[data-autofocus]") ?? el?.querySelector<HTMLElement>(FOCUSABLE);
      auto?.focus();
    }, 40);
    const onKey = (e: KeyboardEvent) => {
      // com diálogos empilhados, só o de cima responde
      const stack = document.querySelectorAll('[aria-modal="true"]');
      if (stack.length && stack[stack.length - 1] !== el) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab" || !el) return;
      const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => n.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [open, ref]);
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  tone?: "light" | "dark";
}

const widths = { sm: "max-w-[440px]", md: "max-w-[560px]", lg: "max-w-[760px]", xl: "max-w-[960px]" };

export function Modal({ open, onClose, title, description, children, footer, size = "md", tone = "light" }: ModalProps) {
  const mounted = useMounted();
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  useFocusTrap(open, ref, onClose);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-base/70 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            aria-hidden
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === "string" ? title : undefined}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            className={cn(
              "relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-panel sm:rounded-panel",
              widths[size],
              tone === "light"
                ? "bg-white text-ink shadow-[var(--shadow-lg)]"
                : "border border-[var(--line)] bg-surface-1 text-lav-clara shadow-[var(--shadow-lg)]",
            )}
          >
            <ToneProvider value={tone}>
              <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 sm:px-7">
                <div className="min-w-0">
                  <h2 className="t-h4">{title}</h2>
                  {description && (
                    <p className={cn("mt-1 text-[14px] leading-[22px]", tone === "light" ? "text-ink-soft" : "text-lav-suave")}>{description}</p>
                  )}
                </div>
                <button
                  onClick={onClose}
                  aria-label="Fechar"
                  className={cn(
                    "-mr-2 -mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-ctl transition-colors",
                    tone === "light" ? "text-ink-soft hover:bg-indigo/[0.07] hover:text-ink" : "text-lav-suave hover:bg-surface-2",
                  )}
                >
                  <X className="h-5 w-5" strokeWidth={1.75} />
                </button>
              </div>
              <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-6 pb-6 sm:px-7">{children}</div>
              {footer && (
                <div
                  className={cn(
                    "flex flex-col-reverse gap-2 border-t px-6 py-4 sm:flex-row sm:justify-end sm:px-7",
                    tone === "light" ? "border-[var(--line-light)] bg-[#fafbff]" : "border-[var(--line)]",
                  )}
                >
                  {footer}
                </div>
              )}
            </ToneProvider>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  side?: "right" | "left";
  tone?: "light" | "dark";
  width?: string;
  hideHeader?: boolean;
}

export function Drawer({ open, onClose, title, description, children, footer, side = "right", tone = "light", width = "max-w-[520px]", hideHeader }: DrawerProps) {
  const mounted = useMounted();
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  useFocusTrap(open, ref, onClose);
  if (!mounted) return null;
  const x = side === "right" ? "100%" : "-100%";
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80]">
          <motion.div
            className="absolute inset-0 bg-base/70 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-hidden
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === "string" ? title : undefined}
            initial={reduce ? { opacity: 0 } : { x }}
            animate={reduce ? { opacity: 1 } : { x: 0 }}
            exit={reduce ? { opacity: 0 } : { x }}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
            className={cn(
              "absolute inset-y-0 flex w-full flex-col",
              width,
              side === "right" ? "right-0 rounded-l-panel" : "left-0 rounded-r-panel",
              tone === "light" ? "bg-white text-ink shadow-[var(--shadow-lg)]" : "border-[var(--line)] bg-base text-lav-clara shadow-[var(--shadow-lg)]",
            )}
          >
            <ToneProvider value={tone}>
              {!hideHeader && (
                <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
                  <div>
                    <h2 className="t-h4">{title}</h2>
                    {description && <p className={cn("mt-1 text-[14px] leading-[22px]", tone === "light" ? "text-ink-soft" : "text-lav-suave")}>{description}</p>}
                  </div>
                  <button
                    onClick={onClose}
                    aria-label="Fechar"
                    className={cn(
                      "-mr-2 inline-flex h-9 w-9 items-center justify-center rounded-ctl transition-colors",
                      tone === "light" ? "text-ink-soft hover:bg-indigo/[0.07]" : "text-lav-suave hover:bg-surface-2",
                    )}
                  >
                    <X className="h-5 w-5" strokeWidth={1.75} />
                  </button>
                </div>
              )}
              <div className={cn("min-h-0 flex-1 overflow-y-auto", hideHeader ? "" : "px-6 pb-6", tone === "light" ? "scroll-thin" : "scroll-thin-dark")}>{children}</div>
              {footer && (
                <div className={cn("flex flex-col-reverse gap-2 border-t px-6 py-4 sm:flex-row sm:justify-end", tone === "light" ? "border-[var(--line-light)] bg-[#fafbff]" : "border-[var(--line)]")}>
                  {footer}
                </div>
              )}
            </ToneProvider>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
