import type { PayType, PayrollStatus } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';

export interface Employee {
  id: string;
  name: string;
  role: string | null;
  cpf: string | null;
  phone: string | null;
  pixKey: string | null;
  payType: PayType;
  amountCents: number;
  commissionPct: number;
  payDay: number;
  active: boolean;
  /** Meta de vendas do mês (F4 T3). */
  goalCents: number;
  /** Pessoa da equipe que entra no sistema com esta ficha. */
  userId: string | null;
}

export interface PayrollPayment {
  id: string;
  employeeId: string;
  period: string;
  status: PayrollStatus;
  baseCents: number;
  days: number | null;
  salesCents: number;
  commissionCents: number;
  advancesCents: number;
  discountsCents: number;
  totalCents: number;
  dueDate: string;
  paidAt: string | null;
  publicCode: string;
}

export interface PayrollAdvance {
  id: string;
  employeeId: string;
  kind: 'advance' | 'discount';
  amountCents: number;
  note: string | null;
  occurredOn: string;
  paymentId: string | null;
}

/** Só o dono lê. Quem não é dono recebe lista vazia (a tela nem mostra o módulo). */
export function useEmployees() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['employees', companyId],
    enabled: !!companyId && active?.role === 'owner',
    queryFn: async (): Promise<Employee[]> => {
      const { data, error } = await client
        .from('employees')
        .select('id, name, role, cpf, phone, pix_key, pay_type, amount_cents, commission_pct, pay_day, active, goal_cents, user_id')
        .eq('company_id', companyId!)
        .order('name');
      if (error) fail(error);
      return (data ?? []).map((e) => ({
        id: e.id,
        name: e.name,
        role: e.role,
        cpf: e.cpf,
        phone: e.phone,
        pixKey: e.pix_key,
        payType: e.pay_type as PayType,
        amountCents: e.amount_cents,
        commissionPct: Number(e.commission_pct),
        payDay: e.pay_day,
        active: e.active,
        goalCents: e.goal_cents,
        userId: e.user_id,
      }));
    },
  });
}

export interface EmployeeValues {
  name: string;
  role: string;
  cpf: string;
  phone: string;
  pixKey: string;
  payType: PayType;
  amountCents: number;
  commissionPct: number;
  payDay: number;
  active: boolean;
  goalCents?: number;
  userId?: string | null;
}

export function useSaveEmployee() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({ id, values: v }: { id?: string; values: EmployeeValues }) => {
      const row = {
        name: v.name.trim(),
        role: v.role.trim() || null,
        cpf: v.cpf.replace(/\D/g, '') || null,
        phone: v.phone.trim() || null,
        pix_key: v.pixKey.trim() || null,
        pay_type: v.payType,
        amount_cents: v.amountCents,
        commission_pct: v.commissionPct,
        pay_day: v.payDay,
        active: v.active,
        ...(v.goalCents !== undefined ? { goal_cents: v.goalCents } : {}),
        ...(v.userId !== undefined ? { user_id: v.userId } : {}),
      };
      const { error } = id
        ? await client.from('employees').update(row).eq('id', id)
        : await client.from('employees').insert({ ...row, company_id: companyId! });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employees', companyId] }),
  });
}

export function usePayrollPayments(period: string) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['payroll', companyId, period],
    enabled: !!companyId && active?.role === 'owner',
    queryFn: async (): Promise<PayrollPayment[]> => {
      const { data, error } = await client
        .from('payroll_payments')
        .select('id, employee_id, period, status, base_cents, days, sales_cents, commission_cents, advances_cents, discounts_cents, total_cents, due_date, paid_at, public_code')
        .eq('company_id', companyId!)
        .eq('period', period)
        .neq('status', 'canceled');
      if (error) fail(error);
      return (data ?? []).map((p) => ({
        id: p.id,
        employeeId: p.employee_id,
        period: p.period,
        status: p.status as PayrollStatus,
        baseCents: p.base_cents,
        days: p.days,
        salesCents: p.sales_cents,
        commissionCents: p.commission_cents,
        advancesCents: p.advances_cents,
        discountsCents: p.discounts_cents,
        totalCents: p.total_cents,
        dueDate: p.due_date,
        paidAt: p.paid_at,
        publicCode: p.public_code,
      }));
    },
  });
}

/** Agenda de pagamentos: todos os meses, os mais novos primeiro (inclui cancelados). */
export function usePayrollHistory() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['payroll', companyId, 'all'],
    enabled: !!companyId && active?.role === 'owner',
    queryFn: async (): Promise<PayrollPayment[]> => {
      const { data, error } = await client
        .from('payroll_payments')
        .select('id, employee_id, period, status, base_cents, days, sales_cents, commission_cents, advances_cents, discounts_cents, total_cents, due_date, paid_at, public_code')
        .eq('company_id', companyId!)
        .order('due_date', { ascending: false })
        .limit(300);
      if (error) fail(error);
      return (data ?? []).map((p) => ({
        id: p.id,
        employeeId: p.employee_id,
        period: p.period,
        status: p.status as PayrollStatus,
        baseCents: p.base_cents,
        days: p.days,
        salesCents: p.sales_cents,
        commissionCents: p.commission_cents,
        advancesCents: p.advances_cents,
        discountsCents: p.discounts_cents,
        totalCents: p.total_cents,
        dueDate: p.due_date,
        paidAt: p.paid_at,
        publicCode: p.public_code,
      }));
    },
  });
}

/** Quanto cada pessoa vendeu no mês (só o dono): base da comissão. */
export function useSellerSales(period: string) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['sales', companyId, 'by-seller', period],
    enabled: !!companyId && active?.role === 'owner',
    queryFn: async (): Promise<Map<string, number>> => {
      const { data, error } = await client.rpc('seller_sales', { p_company: companyId!, p_period: period });
      if (error) fail(error);
      return new Map((data ?? []).map((r) => [r.employee_id, Number(r.total_cents)]));
    },
  });
}

export function usePayrollAdvances() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['payroll-advances', companyId],
    enabled: !!companyId && active?.role === 'owner',
    queryFn: async (): Promise<PayrollAdvance[]> => {
      const { data, error } = await client
        .from('payroll_advances')
        .select('id, employee_id, kind, amount_cents, note, occurred_on, payment_id')
        .eq('company_id', companyId!)
        .order('occurred_on', { ascending: false })
        .limit(200);
      if (error) fail(error);
      return (data ?? []).map((a) => ({
        id: a.id,
        employeeId: a.employee_id,
        kind: a.kind as PayrollAdvance['kind'],
        amountCents: a.amount_cents,
        note: a.note,
        occurredOn: a.occurred_on,
        paymentId: a.payment_id,
      }));
    },
  });
}

function usePayrollMutation<V>(fn: (client: ReturnType<typeof useCompany>['client'], v: V) => Promise<unknown>) {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: (v: V) => fn(client, v),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['payroll', companyId] });
      void qc.invalidateQueries({ queryKey: ['payroll-advances', companyId] });
    },
  });
}

export const usePreparePayroll = () =>
  usePayrollMutation<{ employeeId: string; period: string; days?: number }>(async (c, v) => {
    const { error } = await c.rpc('prepare_payroll_payment', { p_employee: v.employeeId, p_period: v.period, p_days: v.days });
    if (error) fail(error);
  });

export const useMarkPayrollPaid = () =>
  usePayrollMutation<string>(async (c, id) => {
    const { error } = await c.rpc('mark_payroll_paid', { p_payment: id });
    if (error) fail(error);
  });

export const useCancelPayroll = () =>
  usePayrollMutation<string>(async (c, id) => {
    const { error } = await c.rpc('cancel_payroll_payment', { p_payment: id });
    if (error) fail(error);
  });

export const useAddAdvance = () =>
  usePayrollMutation<{ employeeId: string; kind: 'advance' | 'discount'; amountCents: number; note: string }>(async (c, v) => {
    const { error } = await c.rpc('add_payroll_advance', { p_employee: v.employeeId, p_kind: v.kind, p_amount_cents: v.amountCents, p_note: v.note });
    if (error) fail(error);
  });

/** Quem vendeu (comissão). */
export function useSetSaleSeller() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (v: { saleId: string; employeeId: string | null }) => {
      const { error } = await client.rpc('set_sale_seller', { p_sale: v.saleId, p_employee: v.employeeId as string });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sales', companyId] }),
  });
}
