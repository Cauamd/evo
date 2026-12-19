"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Search, X } from "lucide-react";
import { cn } from "@/lib/format";
import { Input } from "./Field";

export type SortDir = "asc" | "desc";

export function useSort<T, K extends string>(rows: T[], initial: NoInfer<K>, getters: Record<K, (r: T) => string | number>, initialDir: SortDir = "asc") {
  const [key, setKey] = useState<K>(initial);
  const [dir, setDir] = useState<SortDir>(initialDir);
  const sorted = useMemo(() => {
    const g = getters[key];
    return [...rows].sort((a, b) => {
      const va = g(a);
      const vb = g(b);
      const r = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "pt-BR");
      return dir === "asc" ? r : -r;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, key, dir]);
  const toggle = (k: K) => {
    if (k === key) setDir(dir === "asc" ? "desc" : "asc");
    else {
      setKey(k);
      setDir("asc");
    }
  };
  return { sorted, key, dir, toggle };
}

export function SortHeader({ label, active, dir, onClick, align = "left", className }: { label: string; active: boolean; dir: SortDir; onClick: () => void; align?: "left" | "right"; className?: string }) {
  const Icon = !active ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"} className={cn("px-4 py-3 font-normal", align === "right" && "text-right", className)}>
      <button onClick={onClick} className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-[6px] text-[13px] transition-colors hover:text-ink", active ? "text-ink" : "text-ink-soft", align === "right" && "flex-row-reverse")}>
        {label}
        <Icon className={cn("h-3.5 w-3.5", !active && "opacity-50")} strokeWidth={1.75} aria-hidden />
      </button>
    </th>
  );
}

export function Th({ children, align = "left", className }: { children?: ReactNode; align?: "left" | "right"; className?: string }) {
  return (
    <th scope="col" className={cn("px-4 py-3 text-[13px] font-normal text-ink-soft", align === "right" && "text-right", className)}>
      {children}
    </th>
  );
}

/** Tabela que rola na horizontal dentro do próprio card (nunca a página) */
export function TableShell({ children, className, minWidth = 720 }: { children: ReactNode; className?: string; minWidth?: number }) {
  return (
    <div className={cn("scroll-thin relative -mx-px overflow-x-auto", className)}>
      <table className="w-full border-collapse text-left text-[14px]" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}

export const trClass = "border-t border-[var(--line-light)] transition-colors hover:bg-lav-clara/50";
export const tdClass = "px-4 py-3 align-middle";

export function SearchInput({ value, onChange, placeholder, className, id = "busca" }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string; id?: string }) {
  return (
    <div className={cn("relative w-full sm:max-w-[340px]", className)}>
      <label htmlFor={id} className="sr-only">
        {placeholder}
      </label>
      <Input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        leading={<Search className="h-4 w-4" strokeWidth={1.75} />}
        trailing={
          value ? (
            <button type="button" onClick={() => onChange("")} aria-label="Limpar busca" className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-ink-soft hover:bg-indigo/[0.07] hover:text-ink">
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          ) : undefined
        }
        className="[&::-webkit-search-cancel-button]:hidden"
      />
    </div>
  );
}

export function FilterChips<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {items.map((it) => {
        const active = it.value === value;
        return (
          <button
            key={it.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(it.value)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[14px] transition-colors",
              active ? "border-brand-solid bg-brand-solid text-brand-solid-contrast" : "border-[var(--line-light)] bg-white text-ink-soft hover:border-[var(--line-light-hover)] hover:text-ink",
            )}
          >
            {it.label}
            {it.count !== undefined && <span className={cn("t-data text-[12px]", active ? "text-brand-solid-contrast/70" : "text-ink-soft/70")}>{it.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
export const matches = (q: string, ...fields: (string | undefined)[]) => {
  const n = norm(q.trim());
  if (!n) return true;
  return fields.some((f) => f && norm(f).includes(n));
};
