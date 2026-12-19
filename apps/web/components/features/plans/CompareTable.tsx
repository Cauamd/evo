"use client";

import { Fragment, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, ChevronDown, Minus } from "lucide-react";
import {
  FEATURES,
  FEATURE_GROUP_LABEL,
  LANDING_LABEL,
  LEVEL_LABEL,
  LIMIT_LABEL,
  MODULE_OFFERS,
  PLANS,
  planAtLeast,
  offerLevel,
  type FeatureGroup,
  type LandingLevel,
  type LimitKind,
  type Plan,
  type PlanTier,
} from "@/lib/plans";
import { cn } from "@/lib/format";
import { Card } from "@/components/ui/primitives";

type Cell = boolean | string | undefined;

interface Row {
  id: string;
  label: string;
  cell: (p: Plan) => Cell;
  /** Texto ao expandir: por plano ou um só para a linha */
  detail?: ((p: Plan) => string | undefined) | string;
}

const LIMITS: LimitKind[] = ["produtos", "clientes", "vendasMes", "usuarios"];

const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: "Módulos",
    rows: MODULE_OFFERS.map((o) => ({
      id: `m-${o.id}`,
      label: o.name,
      cell: (p) => {
        const l = offerLevel(p, o);
        return l ? LEVEL_LABEL[l] : undefined;
      },
      detail: o.levels ? (p) => {
        const l = offerLevel(p, o);
        return l ? o.levels?.[l] ?? o.description : undefined;
      } : o.description,
    })),
  },
  {
    title: "Limites",
    rows: LIMITS.map((k) => ({
      id: `l-${k}`,
      label: `${LIMIT_LABEL[k].many[0].toUpperCase()}${LIMIT_LABEL[k].many.slice(1)}${LIMIT_LABEL[k].per ? ` ${LIMIT_LABEL[k].per}` : ""}`,
      cell: (p) => (p.limits[k] === null ? "Ilimitado" : String(p.limits[k])),
    })),
  },
  ...(Object.keys(FEATURE_GROUP_LABEL) as FeatureGroup[]).map((g) => ({
    title: FEATURE_GROUP_LABEL[g],
    rows: [
      ...FEATURES.filter((f) => f.group === g).map<Row>((f) => ({
        id: `f-${f.id}`,
        label: f.name,
        cell: (p) => planAtLeast(p.id, f.minPlan),
        detail: f.benefit,
      })),
      ...(g === "marca"
        ? [
            {
              id: "landing",
              label: "Desconto na landing page",
              cell: (p: Plan) => {
                const d = Object.entries(p.landingDiscount ?? {}) as [LandingLevel, number][];
                return d.length ? d.map(([l, v]) => `${v}% ${LANDING_LABEL[l]}`).join(" · ") : undefined;
              },
            },
          ]
        : []),
    ],
  })),
];

function CellView({ v }: { v: Cell }) {
  if (v === true)
    return (
      <span className="inline-flex text-sucesso-ink">
        <Check className="h-4 w-4" strokeWidth={2.25} aria-hidden />
        <span className="sr-only">Incluso</span>
      </span>
    );
  if (!v)
    return (
      <span className="inline-flex text-ink-soft/50">
        <Minus className="h-4 w-4" aria-hidden />
        <span className="sr-only">Não incluso</span>
      </span>
    );
  return <span className="t-data inline-flex whitespace-nowrap rounded-full bg-lav-clara px-2.5 py-0.5 text-[12px] text-indigo">{v}</span>;
}

export function CompareTable({ suggested }: { suggested?: PlanTier }) {
  const [open, setOpen] = useState<string[]>([]);
  const reduce = useReducedMotion();
  const toggle = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const col = (p: Plan) => cn(p.id === suggested && "bg-indigo/[0.06]");

  return (
    <Card className="mx-auto max-w-[1180px] overflow-hidden p-0">
      <div className="px-6 pb-3 pt-5">
        <h2 className="t-h5 text-ink">Compare por módulo e nível</h2>
        <p className="mt-1 text-[14px] text-ink-soft">Toque numa linha para ver o que ela faz em cada plano.</p>
      </div>
      <div className="scroll-thin relative max-h-[72vh] overflow-auto">
        <table className="w-full min-w-[760px] border-separate border-spacing-0 text-[14px]">
          <caption className="sr-only">Comparação dos planos por módulo, limite e recurso</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 top-0 z-30 border-b border-[var(--line-light)] bg-white px-6 py-3 text-left font-medium text-ink-soft">
                Recurso
              </th>
              {PLANS.map((p) => (
                <th key={p.id} scope="col" className={cn("sticky top-0 z-20 border-b border-[var(--line-light)] bg-white px-4 py-3 text-center font-semibold text-ink", p.id === suggested && "bg-[#f1f2fe]")}>
                  {p.name}
                  {p.id === suggested && <span className="t-caption block font-normal text-indigo">Sugerido</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SECTIONS.map((s) => (
              <Fragment key={s.title}>
                <tr>
                  <th scope="colgroup" colSpan={PLANS.length + 1} className="sticky left-0 bg-[#f7f8ff] px-6 py-2 text-left text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">
                    {s.title}
                  </th>
                </tr>
                {s.rows.map((r) => {
                  const expandable = !!r.detail;
                  const on = open.includes(r.id);
                  return (
                    <Fragment key={r.id}>
                      <tr className="group">
                        <th scope="row" className="sticky left-0 z-10 border-t border-[var(--line-light)] bg-white p-0 text-left font-normal text-ink">
                          {expandable ? (
                            <button type="button" onClick={() => toggle(r.id)} aria-expanded={on} className="focus-ring-inset flex w-full items-center gap-2 px-6 py-3 text-left hover:text-indigo">
                              <motion.span animate={{ rotate: on ? 180 : 0 }} transition={{ duration: reduce ? 0 : 0.2 }} className="shrink-0 text-ink-soft">
                                <ChevronDown className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                              </motion.span>
                              {r.label}
                            </button>
                          ) : (
                            <span className="block px-6 py-3 pl-12">{r.label}</span>
                          )}
                        </th>
                        {PLANS.map((p) => (
                          <td key={p.id} className={cn("border-t border-[var(--line-light)] px-4 py-3 text-center", col(p))}>
                            <CellView v={r.cell(p)} />
                          </td>
                        ))}
                      </tr>
                      {on && r.detail && (
                        <motion.tr initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduce ? 0 : 0.2 }}>
                          <td className="sticky left-0 bg-white px-6 pb-3 pl-12 text-[13px] text-ink-soft">{typeof r.detail === "string" ? r.detail : "Em cada plano:"}</td>
                          {PLANS.map((p) => (
                            <td key={p.id} className={cn("px-4 pb-3 text-center text-[12px] leading-[18px] text-ink-soft", col(p))}>
                              {typeof r.detail === "function" ? r.detail(p) ?? "—" : null}
                            </td>
                          ))}
                        </motion.tr>
                      )}
                    </Fragment>
                  );
                })}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
