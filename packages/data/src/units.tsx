import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from './auth';
import { useCompany } from './company';
import { fail } from './errors';

/** Unidade (filial) da empresa (F4 T4). */
export interface CompanyUnit {
  id: string;
  name: string;
  address: string | null;
  managerName: string | null;
  isMain: boolean;
  active: boolean;
}

export function useUnits() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['units', companyId],
    enabled: !!companyId,
    staleTime: 60_000,
    queryFn: async (): Promise<CompanyUnit[]> => {
      const { data, error } = await client
        .from('units')
        .select('id, name, address, manager_name, is_main, active')
        .eq('company_id', companyId!)
        .order('is_main', { ascending: false })
        .order('name');
      if (error) fail(error);
      return (data ?? []).map((u) => ({ id: u.id, name: u.name, address: u.address, managerName: u.manager_name, isMain: u.is_main, active: u.active }));
    },
  });
}

export interface UnitValues {
  name: string;
  address: string;
  managerName: string;
  active?: boolean;
}

export function useSaveUnit() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({ id, values: v }: { id?: string; values: UnitValues }) => {
      const row = {
        name: v.name.trim(),
        address: v.address.trim() || null,
        manager_name: v.managerName.trim() || null,
        ...(v.active !== undefined ? { active: v.active } : {}),
      };
      const { error } = id
        ? await client.from('units').update(row).eq('id', id)
        : await client.from('units').insert({ ...row, company_id: companyId! });
      if (error) fail(error);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['units', companyId] });
      void qc.invalidateQueries({ queryKey: ['units-overview', companyId] });
    },
  });
}

/** Unidade em uso pela pessoa (null = todas; o que ela registrar vai para a principal). */
export function useMyUnit() {
  const { client, active } = useCompany();
  const { user } = useAuth();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['my-unit', companyId, user?.id ?? null],
    enabled: !!companyId && !!user,
    staleTime: 60_000,
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await client.from('company_members').select('unit_id').eq('company_id', companyId!).eq('user_id', user!.id).maybeSingle();
      if (error) fail(error);
      return data?.unit_id ?? null;
    },
  });
}

/** Troca a unidade em uso e recarrega o que depende dela (vendas, caixa, estoque). */
export function useSetMyUnit() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (unitId: string | null) => {
      const { error } = await client.rpc('set_my_unit', { p_company: companyId!, p_unit: unitId });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries(),
  });
}

/** Unidade escolhida e lista (só quando há mais de uma unidade ativa o seletor aparece). */
export function useUnitScope() {
  const units = useUnits();
  const mine = useMyUnit();
  const ativas = (units.data ?? []).filter((u) => u.active);
  const atual = ativas.find((u) => u.id === mine.data) ?? null;
  return {
    units: ativas,
    multi: ativas.length > 1,
    /** null = todas */
    unitId: atual?.id ?? null,
    unit: atual,
    loading: units.isLoading || mine.isLoading,
  };
}

/** Unidade onde a pessoa registra agora (a escolhida ou, em "todas", a principal), como o banco decide. */
export function useWorkingUnitId(): { unitId: string | null; loading: boolean } {
  const units = useUnits();
  const mine = useMyUnit();
  const ativas = (units.data ?? []).filter((u) => u.active);
  const id = ativas.find((u) => u.id === mine.data)?.id ?? ativas.find((u) => u.isMain)?.id ?? null;
  return { unitId: id, loading: units.isLoading || mine.isLoading };
}

/** Saldo de um produto (ou de todos) por unidade. */
export function useUnitStock(productId?: string | null) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['unit-stock', companyId, productId ?? null],
    enabled: !!companyId,
    queryFn: async () => {
      let q = client.from('unit_stock_levels').select('product_id, unit_id, quantity').eq('company_id', companyId!);
      if (productId) q = q.eq('product_id', productId);
      const { data, error } = await q;
      if (error) fail(error);
      return (data ?? []).map((r) => ({ productId: r.product_id, unitId: r.unit_id, quantity: Number(r.quantity) }));
    },
  });
}

export function useTransferStock() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (v: { productId: string; fromUnit: string; toUnit: string; quantity: number; note?: string }) => {
      const { error } = await client.rpc('transfer_stock', {
        p_product: v.productId,
        p_from: v.fromUnit,
        p_to: v.toUnit,
        p_quantity: v.quantity,
        ...(v.note?.trim() ? { p_note: v.note.trim() } : {}),
      });
      if (error) fail(error);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['unit-stock', companyId] });
      void qc.invalidateQueries({ queryKey: ['unit-transfers', companyId] });
      void qc.invalidateQueries({ queryKey: ['stock-movements'] });
      void qc.invalidateQueries({ queryKey: ['products', companyId] });
    },
  });
}

export interface UnitOverview {
  unitId: string;
  name: string;
  isMain: boolean;
  salesCount: number;
  totalCents: number;
  /** null = a pessoa não vê custo */
  profitCents: number | null;
  openCash: boolean;
}

export function useUnitsOverview(month?: string) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['units-overview', companyId, month ?? null],
    enabled: !!companyId,
    queryFn: async (): Promise<UnitOverview[]> => {
      const { data, error } = await client.rpc('units_overview', { p_company: companyId!, ...(month ? { p_month: `${month}-01` } : {}) });
      if (error) fail(error);
      return (data ?? []).map((r) => ({
        unitId: r.unit_id,
        name: r.name,
        isMain: r.is_main,
        salesCount: r.sales_count,
        totalCents: Number(r.total_cents),
        profitCents: r.profit_cents === null ? null : Number(r.profit_cents),
        openCash: r.open_cash,
      }));
    },
  });
}

export interface UnitDetail {
  receivedTodayCents: number;
  /** null = só o dono vê a equipe */
  staffCount: number | null;
  topItems: string[];
}

/** Complemento da visão consolidada: recebido hoje, equipe ativa e mais vendidos do mês, por unidade. */
export function useUnitsDetail(month?: string) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['units-overview', companyId, 'detail', month ?? null],
    enabled: !!companyId,
    queryFn: async (): Promise<Map<string, UnitDetail>> => {
      const { data, error } = await client.rpc('units_detail', { p_company: companyId!, ...(month ? { p_month: `${month}-01` } : {}) });
      if (error) fail(error);
      return new Map(
        (data ?? []).map((r) => [r.unit_id, { receivedTodayCents: Number(r.received_today_cents), staffCount: r.staff_count, topItems: r.top_items ?? [] }]),
      );
    },
  });
}

export interface UnitTransfer {
  id: string;
  productId: string;
  quantity: number;
  fromUnit: string;
  toUnit: string | null;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
}

/** Últimas transferências entre unidades (cada uma são dois movimentos com a mesma referência). */
export function useUnitTransfers(limit = 30) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['unit-transfers', companyId, limit],
    enabled: !!companyId,
    queryFn: async (): Promise<UnitTransfer[]> => {
      const { data, error } = await client
        .from('stock_movements')
        .select('id, product_id, unit_id, quantity, note, ref_id, created_by, created_at')
        .eq('company_id', companyId!)
        .eq('kind', 'transfer')
        .order('created_at', { ascending: false })
        .limit(limit * 2);
      if (error) fail(error);
      const rows = data ?? [];
      const destino = new Map(rows.filter((r) => Number(r.quantity) > 0).map((r) => [r.ref_id, r.unit_id]));
      return rows
        .filter((r) => Number(r.quantity) < 0)
        .map((r) => ({
          id: r.id,
          productId: r.product_id,
          quantity: Math.abs(Number(r.quantity)),
          fromUnit: r.unit_id,
          toUnit: destino.get(r.ref_id) ?? null,
          note: r.note,
          createdBy: r.created_by,
          createdAt: r.created_at,
        }));
    },
  });
}
