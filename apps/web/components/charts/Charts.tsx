"use client";

import { useId, useState } from "react";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart as RAreaChart,
  Bar,
  BarChart as RBarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { money, moneyCompact, pct, cn } from "@/lib/format";

/* Paleta dos gráficos (brand book): índigo e lavanda. Nunca coral. */
export const CHART = {
  // var(--brand*): segue a marca própria (BrandProvider); sem marca, valores Evo do globals.css
  line: "var(--brand)",
  donut: ["#363B6C", "var(--brand)", "var(--brand-hover)", "var(--brand-muted)", "#8FA8FF", "#2B3062"],
  muted: "var(--brand-muted)",
  hover: "var(--brand-hover)",
  grid: "rgba(54,59,108,0.08)",
  axis: "#4A4F7D",
};

const axisTick = { fill: CHART.axis, fontSize: 12, fontFamily: "var(--font-mono)" };

/** Cada ponto pode trazer uma linha extra no tooltip (ex.: "Lucro R$ 420,00 · 35%") */
export interface ChartPoint {
  label: string;
  value: number;
  note?: string;
}

function ChartTooltip({ active, payload, label, formatter = money, dark }: { active?: boolean; payload?: { value: number; name?: string; color?: string; payload?: ChartPoint }[]; label?: string; formatter?: (v: number) => string; dark?: boolean }) {
  if (!active || !payload?.length) return null;
  return (
    <div className={cn("rounded-[10px] px-3 py-2 shadow-[var(--shadow-md)]", dark ? "border border-[var(--line)] bg-surface-2" : "bg-ink")}>
      {label && <p className="t-tag text-lav-suave/80">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="t-data text-[14px] font-medium text-lav-clara">
          {payload.length > 1 && p.name ? `${p.name}: ` : ""}
          {formatter(p.value)}
        </p>
      ))}
      {payload[0]?.payload?.note && <p className="t-data mt-0.5 text-[12px] text-sucesso">{payload[0].payload.note}</p>}
    </div>
  );
}

/** Mini gráfico dos KPIs */
export function Sparkline({ data, color = CHART.line, dark, height = 52 }: { data: number[]; color?: string; dark?: boolean; height?: number }) {
  const id = useId().replace(/:/g, "");
  const points = data.map((v, i) => ({ i, v }));
  return (
    <div style={{ height }} className="w-full" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <RAreaChart data={points} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`sp-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={dark ? 0.55 : 0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#sp-${id})`} isAnimationActive animationDuration={1100} dot={false} />
        </RAreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Linha em área (evolução) */
export function AreaTrend({ data, height = 280, highlightIndex }: { data: ChartPoint[]; height?: number; highlightIndex?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RAreaChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`ar-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART.line} stopOpacity={0.28} />
              <stop offset="100%" stopColor={CHART.line} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={CHART.grid} strokeDasharray="4 4" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} dy={8} interval="preserveStartEnd" minTickGap={16} />
          <YAxis tickLine={false} axisLine={false} tick={axisTick} tickFormatter={(v: number) => moneyCompact(v)} width={72} />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: CHART.line, strokeDasharray: "4 4", strokeOpacity: 0.5 }} />
          <Area
            type="monotone"
            dataKey="value"
            stroke={CHART.line}
            strokeWidth={2.5}
            fill={`url(#ar-${id})`}
            animationDuration={1200}
            activeDot={{ r: 5, fill: CHART.line, stroke: "#fff", strokeWidth: 2 }}
            dot={(p: { cx?: number; cy?: number; index?: number }) =>
              p.index === highlightIndex && p.cx != null && p.cy != null ? (
                <circle key={`d-${p.index}`} cx={p.cx} cy={p.cy} r={5} fill={CHART.line} stroke="#fff" strokeWidth={2} />
              ) : (
                <g key={`d-${p.index}`} />
              )
            }
          />
        </RAreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Barras (12 meses) com o selecionado em destaque */
export function MonthBars({ data, selected, height = 280, onSelect, formatter = money }: { data: ChartPoint[]; selected?: number; height?: number; onSelect?: (i: number) => void; formatter?: (v: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RBarChart data={data} margin={{ top: 12, right: 4, bottom: 0, left: 0 }} onMouseLeave={() => setHover(null)}>
          <CartesianGrid vertical={false} stroke={CHART.grid} strokeDasharray="4 4" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} dy={8} interval="preserveStartEnd" minTickGap={6} />
          <YAxis tickLine={false} axisLine={false} tick={axisTick} tickFormatter={(v: number) => moneyCompact(v)} width={72} />
          <Tooltip content={<ChartTooltip formatter={formatter} />} cursor={{ fill: "rgba(54,59,108,0.05)", radius: 8 }} />
          <Bar
            dataKey="value"
            radius={[8, 8, 4, 4]}
            maxBarSize={44}
            animationDuration={900}
            onMouseEnter={(_, i) => setHover(i)}
            onClick={(_, i) => onSelect?.(i)}
            style={{ cursor: onSelect ? "pointer" : "default" }}
          >
            {data.map((_, i) => (
              <Cell key={i} fill={i === selected ? CHART.line : hover === i ? CHART.hover : CHART.muted} />
            ))}
          </Bar>
        </RBarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Barras horizontais simples (por fornecedor) */
export function HBars({ data, height = 260, formatter = money }: { data: { label: string; value: number }[]; height?: number; formatter?: (v: number) => string }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RBarChart data={data} layout="vertical" margin={{ top: 0, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid horizontal={false} stroke={CHART.grid} strokeDasharray="4 4" />
          <XAxis type="number" tickLine={false} axisLine={false} tick={axisTick} tickFormatter={(v: number) => moneyCompact(v)} />
          <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} tick={{ ...axisTick, fontFamily: "var(--font-sans)", fill: "#0A0B1E" }} width={150} />
          <Tooltip content={<ChartTooltip formatter={formatter} />} cursor={{ fill: "rgba(54,59,108,0.05)" }} />
          <Bar dataKey="value" radius={[4, 8, 8, 4]} maxBarSize={28} animationDuration={900}>
            {data.map((_, i) => (
              <Cell key={i} fill={CHART.donut[i % CHART.donut.length]} />
            ))}
          </Bar>
        </RBarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Rosca com total no centro e legenda com percentuais */
export function Donut({ data, centerLabel, centerValue, size = 200 }: { data: { label: string; value: number }[]; centerLabel: string; centerValue: string; size?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const [active, setActive] = useState<number | null>(null);
  return (
    <div className="@container">
    <div className="flex flex-col items-center gap-6 @[400px]:flex-row">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              innerRadius="62%"
              outerRadius="100%"
              paddingAngle={2}
              cornerRadius={6}
              stroke="none"
              startAngle={90}
              endAngle={-270}
              animationDuration={1000}
              onMouseEnter={(_, i) => setActive(i)}
              onMouseLeave={() => setActive(null)}
            >
              {data.map((_, i) => (
                <Cell key={i} fill={CHART.donut[i % CHART.donut.length]} opacity={active === null || active === i ? 1 : 0.35} style={{ transition: "opacity .2s" }} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="max-w-[78%] truncate text-[17px] font-medium leading-6 tracking-[-0.02em] text-ink">{active !== null ? pct((data[active].value / (total || 1)) * 100, 0) : centerValue}</span>
          <span className="t-caption max-w-[110px] truncate text-ink-soft">{active !== null ? data[active].label : centerLabel}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-2.5">
        {data.map((d, i) => (
          <motion.li
            key={d.label}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 + i * 0.05 }}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
            className="flex items-center gap-3 text-[14px]"
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CHART.donut[i % CHART.donut.length] }} aria-hidden />
            <span className="min-w-0 flex-1 truncate text-ink">{d.label}</span>
            <span className="t-data text-[13px] text-ink-soft">{pct((d.value / (total || 1)) * 100, 0)}</span>
          </motion.li>
        ))}
      </ul>
    </div>
    </div>
  );
}
