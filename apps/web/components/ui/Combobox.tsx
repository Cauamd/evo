"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { cn } from "@/lib/format";
import { controlClass } from "./Field";
import { useTone } from "./tone";

export interface ComboOption {
  value: string;
  label: string;
  hint?: ReactNode;
  keywords?: string;
  disabled?: boolean;
}

interface Props {
  value: string;
  onChange: (v: string) => void;
  options: ComboOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: ReactNode;
  invalid?: boolean;
  id?: string;
  className?: string;
  footer?: ReactNode;
  "aria-label"?: string;
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Select com busca, acessível por teclado (setas, Enter, Esc) */
export function Combobox({ value, onChange, options, placeholder = "Escolha…", searchPlaceholder = "Buscar…", emptyText = "Nada encontrado.", invalid, id, className, footer, ...aria }: Props) {
  const tone = useTone();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();
  const selected = options.find((o) => o.value === value);

  const filtered = useMemo(() => {
    const n = norm(q.trim());
    if (!n) return options;
    return options.filter((o) => norm(`${o.label} ${o.keywords ?? ""}`).includes(n));
  }, [q, options]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  useEffect(() => {
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (o?: ComboOption) => {
    if (!o || o.disabled) return;
    onChange(o.value);
    setOpen(false);
    setQ("");
  };

  return (
    <div ref={wrap} className={cn("relative", className)}>
      <button
        type="button"
        id={id}
        role="combobox"
        aria-haspopup="listbox"
        aria-controls={open ? listId : undefined}
        aria-expanded={open}
        aria-label={aria["aria-label"]}
        aria-invalid={invalid || undefined}
        onClick={() => {
          setOpen((o) => !o);
          setActive(Math.max(0, filtered.findIndex((o) => o.value === value)));
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
          } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== " ") {
            // começar a digitar já abre a busca com a letra
            e.preventDefault();
            setQ(e.key);
            setActive(0);
            setOpen(true);
          }
        }}
        className={cn(controlClass(tone, invalid), "flex h-11 items-center justify-between gap-2 px-3.5 text-left focus-visible:border-lav-deco focus-visible:shadow-[0_0_0_3px_rgba(168,163,227,0.35)]")}
      >
        <span className={cn("truncate", !selected && (tone === "light" ? "text-ink-soft/70" : "text-lav-suave/60"))}>{selected?.label ?? placeholder}</span>
        <ChevronsUpDown className={cn("h-4 w-4 shrink-0", tone === "light" ? "text-ink-soft" : "text-lav-suave")} strokeWidth={1.75} aria-hidden />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className={cn(
              "absolute left-0 right-0 z-50 mt-1.5 origin-top overflow-hidden rounded-dd border",
              tone === "light" ? "border-[var(--line-light)] bg-white shadow-[var(--shadow-soft-lg)]" : "border-[var(--line)] bg-surface-1 shadow-[var(--shadow-md)]",
            )}
          >
            <div className={cn("flex items-center gap-2 border-b px-3", tone === "light" ? "border-[var(--line-light)]" : "border-[var(--line)]")}>
              <Search className="h-4 w-4 text-ink-soft" strokeWidth={1.75} aria-hidden />
              <input
                ref={input}
                autoFocus
                value={q}
                role="combobox"
                aria-controls={listId}
                aria-expanded
                aria-activedescendant={filtered[active] ? `${listId}-${active}` : undefined}
                aria-label={searchPlaceholder}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActive((a) => Math.min(filtered.length - 1, a + 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActive((a) => Math.max(0, a - 1));
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    choose(filtered[active]);
                  } else if (e.key === "Escape") {
                    e.stopPropagation();
                    setOpen(false);
                  } else if (e.key === "Tab") setOpen(false);
                }}
                placeholder={searchPlaceholder}
                className="h-10 w-full bg-transparent text-[14px] outline-none focus-visible:shadow-none focus-visible:outline-none"
              />
            </div>
            <ul ref={list} id={listId} role="listbox" className="scroll-thin max-h-64 overflow-y-auto p-1">
              {filtered.length === 0 && <li className="px-3 py-6 text-center text-[14px] text-ink-soft">{emptyText}</li>}
              {filtered.map((o, i) => (
                <li
                  key={o.value}
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={o.value === value}
                  aria-disabled={o.disabled || undefined}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(o)}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-[10px] px-3 py-2 text-[14px]",
                    i === active && (tone === "light" ? "bg-lav-clara" : "bg-surface-2"),
                    o.disabled && "cursor-not-allowed opacity-50",
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate">{o.label}</span>
                    {o.hint && <span className="t-caption block truncate text-ink-soft">{o.hint}</span>}
                  </span>
                  {o.value === value && <Check className="h-4 w-4 shrink-0 text-indigo" strokeWidth={2} aria-hidden />}
                </li>
              ))}
            </ul>
            {footer && <div className={cn("border-t p-1", tone === "light" ? "border-[var(--line-light)]" : "border-[var(--line)]")}>{footer}</div>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
