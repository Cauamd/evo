/** Folha: cálculo do pagamento. Espelha `prepare_payroll_payment` (o banco é quem decide); aqui só pré-visualiza. */

export type PayType = 'monthly' | 'daily' | 'commission';
export const PAY_TYPE_LABEL: Record<PayType, string> = { monthly: 'Fixo mensal', daily: 'Diária', commission: 'Só comissão' };

export interface PayrollInput {
  payType: PayType;
  amountCents: number;
  commissionPct: number;
  /** Dias trabalhados (só diária). */
  days?: number;
  /** Total vendido pelo funcionário no período (vendas confirmadas). */
  salesCents: number;
  advancesCents: number;
  discountsCents: number;
}

export interface PayrollBreakdown {
  baseCents: number;
  commissionCents: number;
  advancesCents: number;
  discountsCents: number;
  /** Nunca negativo. */
  totalCents: number;
}

export function computePayroll(i: PayrollInput): PayrollBreakdown {
  const days = i.payType === 'daily' ? Math.max(0, Math.floor(i.days ?? 0)) : 0;
  const baseCents = i.payType === 'monthly' ? i.amountCents : i.payType === 'daily' ? i.amountCents * days : 0;
  const commissionCents = i.commissionPct > 0 ? Math.round((i.salesCents * i.commissionPct) / 100) : 0;
  return {
    baseCents,
    commissionCents,
    advancesCents: i.advancesCents,
    discountsCents: i.discountsCents,
    totalCents: Math.max(0, baseCents + commissionCents - i.advancesCents - i.discountsCents),
  };
}

/** "2026-12" a partir de uma data ISO (yyyy-mm-dd). */
export const periodOf = (isoDay: string): string => isoDay.slice(0, 7);

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export function periodLabel(period: string): string {
  const [y, m] = period.split('-').map(Number);
  return `${MESES[(m ?? 1) - 1]} de ${y}`;
}

/** Dia do pagamento no período (31 em mês curto vira o último dia). Devolve yyyy-mm-dd. */
export function payrollDueDate(period: string, payDay: number): string {
  const [y, m] = period.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const d = Math.min(Math.max(1, payDay), last);
  return `${period}-${String(d).padStart(2, '0')}`;
}

export type PayrollStatus = 'scheduled' | 'paid' | 'canceled';
export const PAYROLL_STATUS_LABEL: Record<PayrollStatus, string> = { scheduled: 'Agendado', paid: 'Pago', canceled: 'Cancelado' };

/**
 * Situação mostrada na folha: "Agendado" passa a "Atrasado" quando o dia do pagamento já passou (teste da web, FOL-07).
 * É só texto da tela: no banco continua "scheduled" até alguém marcar como pago.
 */
export type PayrollShownStatus = PayrollStatus | 'late';
export const PAYROLL_SHOWN_LABEL: Record<PayrollShownStatus, string> = { ...PAYROLL_STATUS_LABEL, late: 'Atrasado' };

export function payrollShownStatus(status: PayrollStatus, dueDate: string, today: string): PayrollShownStatus {
  return status === 'scheduled' && dueDate < today ? 'late' : status;
}

export function receiptPayrollUrl(baseUrl: string, code: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/recibo/${code}`;
}

export interface PublicPayrollReceipt {
  company_name: string;
  company_logo_url: string | null;
  employee_name: string;
  employee_role: string | null;
  period: string;
  paid_at: string;
  base_cents: number;
  days: number | null;
  sales_cents: number;
  commission_cents: number;
  advances_cents: number;
  discounts_cents: number;
  total_cents: number;
  watermark: boolean;
}
