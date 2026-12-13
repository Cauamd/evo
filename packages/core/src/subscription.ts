/** Assinatura: situação da empresa e o aviso que as telas mostram. */

export type SubscriptionState = 'trial' | 'trial_expired' | 'active' | 'grace' | 'overdue' | 'canceled';

import { PLAN_LABEL, type BillingCycle, type PlanId } from './plans';

export interface SubscriptionInfo {
  state: SubscriptionState;
  /** Plano efetivo agora (teste = deluxe; vencido/cancelado = essencial). */
  plan: PlanId;
  contractedPlan: PlanId;
  billingCycle: BillingCycle;
  requestedPlan: Exclude<PlanId, 'essencial'> | null;
  requestedCycle: BillingCycle | null;
  status: 'trial' | 'active' | 'canceled';
  trialEndsAt: string | null;
  paidUntil: string | null;
  graceEndsAt: string | null;
  daysLeft: number | null;
  priceCents: number | null;
  writable: boolean;
}

export const TRIAL_DAYS = 14;
export const GRACE_DAYS = 7;

type Raw = Record<string, unknown>;

export function parseSubscription(raw: unknown): SubscriptionInfo {
  const r = raw as Raw;
  return {
    state: r.state as SubscriptionState,
    plan: (r.plan as PlanId) ?? 'essencial',
    contractedPlan: (r.contracted_plan as PlanId) ?? 'essencial',
    billingCycle: (r.billing_cycle as BillingCycle) ?? 'monthly',
    requestedPlan: (r.requested_plan as SubscriptionInfo['requestedPlan']) ?? null,
    requestedCycle: (r.requested_cycle as BillingCycle | null) ?? null,
    status: r.status as SubscriptionInfo['status'],
    trialEndsAt: (r.trial_ends_at as string | null) ?? null,
    paidUntil: (r.paid_until as string | null) ?? null,
    graceEndsAt: (r.grace_ends_at as string | null) ?? null,
    daysLeft: r.days_left == null ? null : Number(r.days_left),
    priceCents: r.price_cents == null ? null : Number(r.price_cents),
    writable: r.writable === true,
  };
}

export interface SubscriptionBanner {
  tone: 'info' | 'aviso' | 'erro';
  title: string;
  text: string;
}

const dias = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`;
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Faixa de aviso. null = nada a dizer (assinatura em dia e longe do vencimento). */
export function subscriptionBanner(s: SubscriptionInfo): SubscriptionBanner | null {
  const left = s.daysLeft ?? 0;
  switch (s.state) {
    case 'trial':
      return {
        tone: left <= 3 ? 'aviso' : 'info',
        title: left <= 0 ? 'Seu teste grátis termina hoje' : `Teste grátis: faltam ${dias(left)}`,
        text: 'Depois disso, a conta segue no plano Essencial, com limites de cadastros e vendas.',
      };
    case 'trial_expired':
      return {
        tone: 'erro',
        title: 'Seu teste grátis acabou',
        text: 'Sua conta está no plano Essencial. Escolha um plano para liberar os demais módulos e tirar os limites.',
      };
    case 'active':
      return left <= 5 && s.paidUntil
        ? {
            tone: 'aviso',
            title: left <= 0 ? 'Sua assinatura vence hoje' : `Sua assinatura vence em ${dias(left)}`,
            text: `Vencimento em ${dm(s.paidUntil)}. Há ${GRACE_DAYS} dias de tolerância depois disso.`,
          }
        : null;
    case 'grace':
      return {
        tone: 'aviso',
        title: 'Sua assinatura venceu',
        text: s.graceEndsAt
          ? `Regularize até ${dm(s.graceEndsAt)} para não ficar só com consulta.`
          : 'Regularize para não ficar só com consulta.',
      };
    case 'overdue':
      return {
        tone: 'erro',
        title: 'Assinatura em atraso',
        text: 'A conta está só para consulta. Seus dados continuam salvos e podem ser exportados.',
      };
    case 'canceled':
      return {
        tone: 'erro',
        title: 'Assinatura cancelada',
        text: 'A conta está só para consulta. Seus dados continuam salvos e podem ser exportados.',
      };
  }
}

export const EXPORT_KINDS = [
  { value: 'customers', label: 'Clientes' },
  { value: 'products', label: 'Produtos e estoque' },
  { value: 'sales', label: 'Vendas' },
  { value: 'purchases', label: 'Compras' },
] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number]['value'];

export interface ExportData {
  columns: string[];
  rows: (string | number | boolean | null)[][];
}

/** Valores em centavos viram reais com vírgula na planilha; o resto vai como veio. */
export function exportRows(data: ExportData): (string | number)[][] {
  const money = data.columns.map((c) => /\(centavos\)/i.test(c));
  return data.rows.map((row) =>
    row.map((v, i) => {
      if (v == null) return '';
      if (typeof v === 'boolean') return v ? 'sim' : 'não';
      if (money[i] && typeof v === 'number') return (v / 100).toFixed(2).replace('.', ',');
      return v;
    }),
  );
}

export function exportHeader(data: ExportData): string[] {
  return data.columns.map((c) => c.replace(' (centavos)', ' (R$)'));
}

/** Nome do plano para mostrar: no teste, "Teste grátis (tudo liberado)" em vez do plano interno (Deluxe) — P5. */
export const TRIAL_PLAN_LABEL = 'Teste grátis (tudo liberado)';
export function planDisplayName(sub: Pick<SubscriptionInfo, 'state' | 'plan'>): string {
  return sub.state === 'trial' ? TRIAL_PLAN_LABEL : `Plano ${PLAN_LABEL[sub.plan]}`;
}
