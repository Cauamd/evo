"use client";

import type { ReactNode } from "react";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Card, CountUp } from "@/components/ui/primitives";
import { FilterChips } from "@/components/ui/Table";
import { cn, dateBR, fromInputDate, toInputDate } from "@/lib/format";

export interface Range {
  from: string; // yyyy-mm-dd
  to: string;
}

const iso = (d: Date) => toInputDate(d.toISOString());

export function presetRange(p: "mes" | "3m" | "ano" | "12m"): Range {
  const now = new Date();
  const to = iso(now);
  if (p === "mes") return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to };
  if (p === "3m") return { from: iso(new Date(now.getFullYear(), now.getMonth() - 2, 1)), to };
  if (p === "ano") return { from: iso(new Date(now.getFullYear(), 0, 1)), to };
  return { from: iso(new Date(now.getFullYear() - 1, now.getMonth() + 1, 1)), to };
}

export function inRange(dateIso: string, r: Range) {
  const t = +new Date(dateIso);
  return t >= +new Date(fromInputDate(r.from)) - 12 * 3600_000 && t <= +new Date(fromInputDate(r.to)) + 12 * 3600_000;
}

export function RangePicker({ range, onChange, preset, onPreset }: { range: Range; onChange: (r: Range) => void; preset: string; onPreset: (p: "mes" | "3m" | "ano" | "12m" | "custom") => void }) {
  return (
    <div className="flex flex-col gap-3">
      <FilterChips
        label="Período"
        value={preset as "mes"}
        onChange={(v) => onPreset(v)}
        items={[
          { value: "mes", label: "Este mês" },
          { value: "3m" as "mes", label: "3 meses" },
          { value: "ano" as "mes", label: "Este ano" },
          { value: "12m" as "mes", label: "12 meses" },
        ]}
      />
      <div className="grid grid-cols-2 gap-2 sm:max-w-[360px]">
        <Field label="De" htmlFor="r-from">
          <Input id="r-from" type="date" className="t-data h-10" value={range.from} max={range.to} onChange={(e) => (onChange({ ...range, from: e.target.value }), onPreset("custom"))} />
        </Field>
        <Field label="Até" htmlFor="r-to">
          <Input id="r-to" type="date" className="t-data h-10" value={range.to} min={range.from} onChange={(e) => (onChange({ ...range, to: e.target.value }), onPreset("custom"))} />
        </Field>
      </div>
    </div>
  );
}

export function ReportActions({ onCsv, disabled }: { onCsv: () => void; disabled?: boolean }) {
  return (
    <>
      <Button variant="secondary" icon={<Printer className="h-4 w-4" strokeWidth={1.75} />} onClick={() => window.print()} disabled={disabled}>
        Imprimir
      </Button>
      <Button variant="primary" icon={<Download className="h-4 w-4" strokeWidth={1.75} />} onClick={onCsv} disabled={disabled}>
        Exportar CSV
      </Button>
    </>
  );
}

export function SummaryCard({ label, value, format, sub, className }: { label: string; value: number; format: (v: number) => string; sub?: ReactNode; className?: string }) {
  return (
    <Card className={cn("p-5", className)}>
      <p className="text-[14px] text-ink-soft">{label}</p>
      <p className="t-kpi mt-1 whitespace-nowrap">
        <CountUp value={value} format={format} duration={0.6} />
      </p>
      {sub && <p className="t-caption mt-1 text-ink-soft">{sub}</p>}
    </Card>
  );
}

export function PrintHeader({ title, range, filters }: { title: string; range: Range; filters: string[] }) {
  return (
    <div className="print-only mb-4">
      <p style={{ fontSize: 18, fontWeight: 600 }}>Evo · {title}</p>
      <p style={{ fontSize: 12 }}>
        Período: {dateBR(fromInputDate(range.from))} a {dateBR(fromInputDate(range.to))}
        {filters.length ? ` · ${filters.join(" · ")}` : ""} · Gerado em {new Date().toLocaleString("pt-BR")}
      </p>
    </div>
  );
}

/** Agrupa por dia (até ~2 meses) ou por mês */
export function groupSeries<T>(items: T[], getDate: (t: T) => string, getValue: (t: T) => number, range: Range) {
  const from = new Date(fromInputDate(range.from));
  const to = new Date(fromInputDate(range.to));
  const days = Math.round((+to - +from) / 86_400_000);
  const byDay = days <= 62;
  const buckets = new Map<string, { label: string; value: number }>();
  const cur = new Date(from);
  const MS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  while (cur <= to) {
    const k = byDay ? toInputDate(cur.toISOString()) : `${cur.getFullYear()}-${cur.getMonth()}`;
    if (!buckets.has(k)) buckets.set(k, { label: byDay ? `${String(cur.getDate()).padStart(2, "0")}/${String(cur.getMonth() + 1).padStart(2, "0")}` : `${MS[cur.getMonth()]}${cur.getFullYear() !== to.getFullYear() ? `/${String(cur.getFullYear()).slice(2)}` : ""}`, value: 0 });
    if (byDay) cur.setDate(cur.getDate() + 1);
    else cur.setMonth(cur.getMonth() + 1, 1);
  }
  for (const it of items) {
    const d = new Date(getDate(it));
    const k = byDay ? toInputDate(d.toISOString()) : `${d.getFullYear()}-${d.getMonth()}`;
    const b = buckets.get(k);
    if (b) b.value = Math.round((b.value + getValue(it)) * 100) / 100;
  }
  return { data: [...buckets.values()], byDay };
}
