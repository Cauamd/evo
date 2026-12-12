import {
  buildPurchasePayload,
  supplierRow,
  type PurchaseLineInput,
  type SupplierLink,
  type SupplierValues,
} from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { DataError, fail } from './errors';

// ---------------------------------------------------------------------------
// Fornecedores
// ---------------------------------------------------------------------------

export interface Supplier {
  id: string;
  name: string;
  phone: string | null;
  link: string | null;
  links: SupplierLink[];
  notes: string | null;
  active: boolean;
  createdAt: string;
}

const COL_FORN = 'id, name, phone, link, links, notes, active, created_at';

type LinhaForn = {
  id: string;
  name: string;
  phone: string | null;
  link: string | null;
  links: unknown;
  notes: string | null;
  active: boolean;
  created_at: string;
};

const paraFornecedor = (s: LinhaForn): Supplier => ({
  id: s.id,
  name: s.name,
  phone: s.phone,
  link: s.link,
  links: Array.isArray(s.links) ? (s.links as SupplierLink[]) : [],
  notes: s.notes,
  active: s.active,
  createdAt: s.created_at,
});

export function useSuppliers() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['suppliers', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<Supplier[]> => {
      const { data, error } = await client
        .from('suppliers')
        .select(COL_FORN)
        .eq('company_id', companyId!)
        .order('name');
      if (error) fail(error);
      return (data ?? []).map(paraFornecedor);
    },
  });
}

export function useSaveSupplier() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({
      id,
      values,
      links,
    }: {
      id?: string;
      values: SupplierValues;
      links: SupplierLink[];
    }): Promise<Supplier> => {
      if (!companyId) throw new DataError('Escolha uma empresa primeiro.');
      const row = { ...supplierRow(values), links: links as never };
      const q = id
        ? client.from('suppliers').update(row).eq('id', id).select(COL_FORN).single()
        : client
            .from('suppliers')
            .insert({ ...row, company_id: companyId })
            .select(COL_FORN)
            .single();
      const { data, error } = await q;
      if (error) fail(error);
      return paraFornecedor(data);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['suppliers', companyId] }),
  });
}

export function useSetSupplierActive() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({ id, active: ativo }: { id: string; active: boolean }) => {
      const { error } = await client.from('suppliers').update({ active: ativo }).eq('id', id);
      if (error) fail(error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['suppliers', companyId] }),
  });
}

export function useDeleteSupplier() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await client.from('suppliers').delete().eq('id', id);
      if (error) fail(error, { inUse: 'Este fornecedor tem compras. Inative em vez de excluir.' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['suppliers', companyId] }),
  });
}

// ---------------------------------------------------------------------------
// Compras
// ---------------------------------------------------------------------------

export interface PurchaseItem {
  id: string;
  productId: string | null;
  description: string;
  quantity: number;
  unitCostCents: number;
  totalCents: number;
}

export interface Purchase {
  id: string;
  number: number;
  supplierId: string | null;
  supplierName: string | null;
  status: 'open' | 'canceled';
  purchasedAt: string;
  totalCents: number;
  paymentMethod: string | null;
  installments: number | null;
  dueDate: string | null;
  paidAt: string | null;
  receivedAt: string | null;
  updateCost: boolean;
  notes: string | null;
  cancelReason: string | null;
  items: PurchaseItem[];
}

const COL_COMPRA =
  'id, number, supplier_id, status, purchased_at, total_cents, payment_method, installments, due_date, paid_at, received_at, update_cost, notes, cancel_reason, suppliers(name), purchase_items(id, position, product_id, description, quantity, unit_cost_cents, total_cents)';

export function usePurchases() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['purchases', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<Purchase[]> => {
      const { data, error } = await client
        .from('purchases')
        .select(COL_COMPRA)
        .eq('company_id', companyId!)
        .order('purchased_at', { ascending: false })
        .order('number', { ascending: false })
        .limit(500);
      if (error) fail(error);
      return (data ?? []).map((p) => ({
        id: p.id,
        number: p.number,
        supplierId: p.supplier_id,
        supplierName: p.suppliers?.name ?? null,
        status: p.status as Purchase['status'],
        purchasedAt: p.purchased_at,
        totalCents: p.total_cents,
        paymentMethod: p.payment_method,
        installments: p.installments,
        dueDate: p.due_date,
        paidAt: p.paid_at,
        receivedAt: p.received_at,
        updateCost: p.update_cost,
        notes: p.notes,
        cancelReason: p.cancel_reason,
        items: [...(p.purchase_items ?? [])]
          .sort((a, b) => a.position - b.position)
          .map((i) => ({
            id: i.id,
            productId: i.product_id,
            description: i.description,
            quantity: Number(i.quantity),
            unitCostCents: i.unit_cost_cents,
            totalCents: i.total_cents,
          })),
      }));
    },
  });
}

function invalidarCompras(qc: ReturnType<typeof useQueryClient>, companyId: string | null) {
  return Promise.all(
    ['purchases', 'products', 'product-costs', 'restock', 'stock-movements', 'summary'].map((k) =>
      qc.invalidateQueries({ queryKey: [k, companyId] }),
    ),
  );
}

export interface NewPurchase {
  id: string;
  supplierId: string | null;
  purchasedAt: string;
  dueDate: string | null;
  payment: string;
  installments: number | null;
  notes?: string;
  paid: boolean;
  receive: boolean;
  updateCost: boolean;
  lines: PurchaseLineInput[];
}

export function useCreatePurchase() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (input: NewPurchase) => {
      if (!companyId) throw new DataError('Escolha uma empresa primeiro.');
      const { data, error } = await client.rpc('create_purchase', {
        p_company: companyId,
        p_purchase: buildPurchasePayload(input) as never,
      });
      if (error) fail(error);
      return data as string;
    },
    onSuccess: () => invalidarCompras(queryClient, companyId),
  });
}

export function useReceivePurchase() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({ id, updateCost }: { id: string; updateCost: boolean }) => {
      const { error } = await client.rpc('receive_purchase', {
        p_purchase: id,
        p_update_cost: updateCost,
      });
      if (error) fail(error);
    },
    onSuccess: () => invalidarCompras(queryClient, companyId),
  });
}

export function useSetPurchasePaid() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({ id, paid }: { id: string; paid: boolean }) => {
      const { error } = await client.rpc('set_purchase_paid', { p_purchase: id, p_paid: paid });
      if (error) fail(error);
    },
    onSuccess: () => invalidarCompras(queryClient, companyId),
  });
}

export function useCancelPurchase() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const { error } = await client.rpc('cancel_purchase', { p_purchase: id, p_reason: reason });
      if (error) fail(error);
    },
    onSuccess: () => invalidarCompras(queryClient, companyId),
  });
}

// ---------------------------------------------------------------------------
// O que repor
// ---------------------------------------------------------------------------

export interface RestockItem {
  productId: string;
  name: string;
  kind: string;
  unit: string;
  quantity: number;
  minStock: number;
  suggested: number;
  lastSupplierId: string | null;
  lastSupplierName: string | null;
}

export function useRestockList(enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['restock', companyId],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<RestockItem[]> => {
      const { data, error } = await client.rpc('restock_list', { p_company: companyId! });
      if (error) fail(error);
      return (data ?? []).map((r) => ({
        productId: r.product_id,
        name: r.name,
        kind: r.kind,
        unit: r.unit,
        quantity: Number(r.quantity),
        minStock: Number(r.min_stock),
        suggested: Number(r.suggested),
        lastSupplierId: r.last_supplier_id,
        lastSupplierName: r.last_supplier_name,
      }));
    },
  });
}

// ---------------------------------------------------------------------------
// Preço por fornecedor (COM-04)
// ---------------------------------------------------------------------------

export interface SupplierPrice {
  supplierId: string | null;
  supplierName: string;
  lastCostCents: number;
  lastAt: string;
  purchases: number;
  lowestCostCents: number;
}

/** Último custo pago a cada fornecedor por um produto. Só quem vê custo, com o módulo Compras ligado. */
export function useProductSupplierPrices(productId: string | null, enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['product-supplier-prices', companyId, productId],
    enabled: !!companyId && !!productId && enabled,
    queryFn: async (): Promise<SupplierPrice[]> => {
      const { data, error } = await client.rpc('product_supplier_prices', { p_product: productId! });
      if (error) fail(error);
      return (data ?? []).map((r) => ({
        supplierId: r.supplier_id,
        supplierName: r.supplier_name,
        lastCostCents: Number(r.last_cost_cents),
        lastAt: r.last_at,
        purchases: Number(r.purchases),
        lowestCostCents: Number(r.lowest_cost_cents),
      }));
    },
  });
}
