/**
 * DRE e fluxo de caixa (F4 T5). O banco soma os fatos (finance_dre, cash_flow); aqui ficam as contas que a tela
 * mostra: margens, saldo dia a dia, primeiro dia negativo e a recorrência das despesas (a mesma regra de
 * expense_occurrences no banco). Datas são dias 'aaaa-mm-dd' e dinheiro em centavos.
 */
import { addDays } from './dates';

export type ExpenseKind = 'fixed' | 'variable';
export type Recurrence = 'none' | 'weekly' | 'monthly';

export const EXPENSE_KIND_LABEL: Record<ExpenseKind, string> = { fixed: 'Fixa', variable: 'Variável' };
export const RECURRENCE_LABEL: Record<Recurrence, string> = { none: 'Uma vez', weekly: 'Toda semana', monthly: 'Todo mês' };
export const EXPENSE_CATEGORIES = ['Ocupação', 'Contas de consumo', 'Equipe', 'Marketing', 'Impostos e taxas', 'Serviços', 'Outros'] as const;

const ultimoDia = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();

/** Datas em que a despesa acontece entre `from` e `to`. Mensal no dia 31 cai no último dia dos meses curtos. */
export function occurrences(e: { startsOn: string; endsOn?: string | null; recurrence: Recurrence }, from: string, to: string): string[] {
  const fim = e.endsOn && e.endsOn < to ? e.endsOn : to;
  const dentro = (d: string) => d >= from && d <= fim && d >= e.startsOn;
  if (e.recurrence === 'none') return dentro(e.startsOn) ? [e.startsOn] : [];
  const out: string[] = [];
  if (e.recurrence === 'weekly') {
    for (let d = e.startsOn, i = 0; d <= fim && i < 600; d = addDays(d, 7), i++) if (dentro(d)) out.push(d);
    return out;
  }
  const [a, m, dia] = e.startsOn.split('-').map(Number) as [number, number, number];
  for (let n = 0; n < 600; n++) {
    const mes0 = m - 1 + n;
    const ano = a + Math.floor(mes0 / 12);
    const mes = (mes0 % 12) + 1;
    const d = `${ano}-${String(mes).padStart(2, '0')}-${String(Math.min(dia, ultimoDia(ano, mes))).padStart(2, '0')}`;
    if (d > fim) break;
    if (dentro(d)) out.push(d);
  }
  return out;
}

export interface DreRaw {
  salesCount: number;
  grossCents: number;
  netCents: number;
  cogsCents: number;
  expenses: { category: string; amountCents: number }[];
}

export interface Dre extends DreRaw {
  discountsCents: number;
  grossProfitCents: number;
  /** % com uma casa (0 quando não vendeu) */
  grossMargin: number;
  expensesCents: number;
  netProfitCents: number;
  netMargin: number;
}

const pct = (parte: number, total: number) => (total ? Math.round((parte / total) * 1000) / 10 : 0);

export function buildDre(raw: DreRaw): Dre {
  const expensesCents = raw.expenses.reduce((s, x) => s + x.amountCents, 0);
  const grossProfitCents = raw.netCents - raw.cogsCents;
  const netProfitCents = grossProfitCents - expensesCents;
  return {
    ...raw,
    discountsCents: Math.max(0, raw.grossCents - raw.netCents),
    grossProfitCents,
    grossMargin: pct(grossProfitCents, raw.netCents),
    expensesCents,
    netProfitCents,
    netMargin: pct(netProfitCents, raw.netCents),
  };
}

export interface FlowEvent {
  date: string;
  amountCents: number;
  label: string;
  projected: boolean;
}

export interface FlowDay {
  date: string;
  inCents: number;
  outCents: number;
  balanceCents: number;
  /** Dia de hoje em diante (o que ainda pode mudar). */
  projected: boolean;
  events: FlowEvent[];
}

/** Saldo dia a dia, a partir do saldo inicial no começo do período. */
export function cashFlowDays(events: FlowEvent[], from: string, to: string, openingCents: number, today: string): FlowDay[] {
  const porDia = new Map<string, FlowEvent[]>();
  for (const e of events) if (e.date >= from && e.date <= to) porDia.set(e.date, [...(porDia.get(e.date) ?? []), e]);
  const dias: FlowDay[] = [];
  let saldo = openingCents;
  for (let d = from, i = 0; d <= to && i < 400; d = addDays(d, 1), i++) {
    const lista = porDia.get(d) ?? [];
    const entra = lista.filter((e) => e.amountCents > 0).reduce((s, e) => s + e.amountCents, 0);
    const sai = -lista.filter((e) => e.amountCents < 0).reduce((s, e) => s + e.amountCents, 0);
    saldo += entra - sai;
    dias.push({ date: d, inCents: entra, outCents: sai, balanceCents: saldo, projected: d >= today, events: lista });
  }
  return dias;
}

/** Primeiro dia projetado com saldo negativo ("dia 18 o caixa fica negativo"). */
export const firstNegativeDay = (days: FlowDay[]): FlowDay | undefined => days.find((d) => d.projected && d.balanceCents < 0);

/**
 * Aviso de caixa negativo (teste da web, FIN-03): mostra o dia em que o saldo COMEÇOU a ficar negativo, não só o primeiro
 * dia de previsão. "started": já aconteceu (antes de hoje); "coming": ainda vai acontecer. `todayBalanceCents` é o saldo de hoje
 * (ou do último dia do período, se o período já acabou), para dizer se continua negativo.
 */
export interface NegativeCashAlert {
  date: string;
  balanceCents: number;
  kind: 'started' | 'coming';
  todayBalanceCents: number | null;
}

export function negativeCashAlert(days: FlowDay[], today: string): NegativeCashAlert | null {
  const first = days.find((d) => d.balanceCents < 0);
  if (!first) return null;
  const upToToday = days.filter((d) => d.date <= today);
  const ref = upToToday.length ? upToToday[upToToday.length - 1]! : null;
  return { date: first.date, balanceCents: first.balanceCents, kind: first.date < today ? 'started' : 'coming', todayBalanceCents: ref ? ref.balanceCents : null };
}

/** Primeiro e último dia do mês 'aaaa-mm'. */
export function monthBounds(month: string): { from: string; to: string } {
  const [a, m] = month.split('-').map(Number) as [number, number];
  return { from: `${month}-01`, to: `${month}-${String(ultimoDia(a, m)).padStart(2, '0')}` };
}
