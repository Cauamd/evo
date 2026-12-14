import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail } from './errors';

export interface PanelPayment {
  id: string;
  period: string;
  totalCents: number;
  dueDate?: string;
  paidAt?: string | null;
  publicCode?: string;
}

export interface MyPanel {
  employee: { id: string; name: string; commissionPct: number; goalCents: number; payDay: number } | null;
  period: string;
  todayCount: number;
  todayCents: number;
  monthCents: number;
  commissionCents: number;
  upcoming: PanelPayment[];
  receipts: PanelPayment[];
}

type Raw = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0);

function lerPagamento(r: Raw): PanelPayment {
  return {
    id: String(r.id),
    period: String(r.period),
    totalCents: num(r.total_cents),
    dueDate: r.due_date ? String(r.due_date) : undefined,
    paidAt: r.paid_at ? String(r.paid_at) : null,
    publicCode: r.public_code ? String(r.public_code) : undefined,
  };
}

/** Painel do funcionário (o dele) ou, para o dono, o de `employeeId`. */
export function useMyPanel(employeeId?: string | null, enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['my-panel', companyId, employeeId ?? null],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<MyPanel> => {
      const { data, error } = await client.rpc('my_panel', { p_company: companyId!, ...(employeeId ? { p_employee: employeeId } : {}) });
      if (error) fail(error);
      const d = (data ?? {}) as Raw;
      const e = d.employee as Raw | null;
      return {
        employee: e
          ? { id: String(e.id), name: String(e.name), commissionPct: num(e.commission_pct), goalCents: num(e.goal_cents), payDay: num(e.pay_day) }
          : null,
        period: String(d.period ?? ''),
        todayCount: num(d.today_count),
        todayCents: num(d.today_cents),
        monthCents: num(d.month_cents),
        commissionCents: num(d.commission_cents),
        upcoming: ((d.upcoming as Raw[] | undefined) ?? []).map(lerPagamento),
        receipts: ((d.receipts as Raw[] | undefined) ?? []).map(lerPagamento),
      };
    },
  });
}

export interface StaffTask {
  id: string;
  employeeId: string;
  title: string;
  done: boolean;
  dueOn: string;
}

/** Tarefas de uma pessoa (dos últimos 7 dias e as que não foram feitas). */
export function useStaffTasks(employeeId: string | null | undefined) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['staff-tasks', companyId, employeeId ?? null],
    enabled: !!companyId && !!employeeId,
    queryFn: async (): Promise<StaffTask[]> => {
      const desde = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
      const { data, error } = await client
        .from('staff_tasks')
        .select('id, employee_id, title, done, due_on')
        .eq('company_id', companyId!)
        .eq('employee_id', employeeId!)
        .or(`done.eq.false,due_on.gte.${desde}`)
        .order('done')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) fail(error);
      return (data ?? []).map((t) => ({ id: t.id, employeeId: t.employee_id, title: t.title, done: t.done, dueOn: t.due_on }));
    },
  });
}

export function useAddTask() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (v: { employeeId: string; title: string }) => {
      const { error } = await client.from('staff_tasks').insert({ company_id: companyId!, employee_id: v.employeeId, title: v.title.trim() });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['staff-tasks', companyId] }),
  });
}

export function useToggleTask() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (v: { id: string; done: boolean }) => {
      const { error } = await client.from('staff_tasks').update({ done: v.done }).eq('id', v.id);
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['staff-tasks', companyId] }),
  });
}

export function useDeleteTask() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await client.from('staff_tasks').delete().eq('id', id);
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['staff-tasks', companyId] }),
  });
}

/** Pessoas da equipe que podem ser ligadas a uma ficha da folha (só o dono). */
export function useLinkableMembers() {
  const { client, active } = useCompany();
  const companyId = active?.role === 'owner' ? active.id : null;
  return useQuery({
    queryKey: ['linkable-members', companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { data, error } = await client.rpc('linkable_members', { p_company: companyId! });
      if (error) fail(error);
      return (data ?? []).map((m) => ({ userId: m.user_id, label: m.label }));
    },
  });
}
