import type { ProductKind, ProductValues, Unit } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail, DataError } from './errors';

export const PRODUCT_COLUMNS =
  'id, company_id, kind, name, sku, category_id, unit, price_cents, min_stock, photo_url, description, track_stock, active, created_at, updated_at';

export interface Category {
  id: string;
  name: string;
  kind: ProductKind;
  active: boolean;
}

export interface Product {
  id: string;
  kind: ProductKind;
  name: string;
  sku: string | null;
  categoryId: string | null;
  categoryName: string;
  unit: Unit;
  priceCents: number;
  /** null quando a pessoa não pode ver custo. */
  costCents: number | null;
  minStock: number;
  photoUrl: string | null;
  description: string | null;
  trackStock: boolean;
  active: boolean;
  /** Saldo atual (soma dos movimentos). */
  stock: number;
  createdAt: string;
  updatedAt: string;
}

/** Produtos, insumos e serviços da empresa com categoria, saldo e (se puder) custo. */
export function useProducts() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['products', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<Product[]> => {
      const [prods, cats, saldos, custos] = await Promise.all([
        client.from('products').select(PRODUCT_COLUMNS).eq('company_id', companyId!).order('name'),
        client.from('categories').select('id, name, kind, active').eq('company_id', companyId!),
        client.from('stock_levels').select('product_id, quantity').eq('company_id', companyId!),
        client.rpc('product_costs', { p_company: companyId! }),
      ]);
      if (prods.error) fail(prods.error);
      if (cats.error) fail(cats.error);
      if (saldos.error) fail(saldos.error);
      const nomeCat = new Map((cats.data ?? []).map((c) => [c.id, c.name]));
      const saldo = new Map((saldos.data ?? []).map((s) => [s.product_id, Number(s.quantity)]));
      const custo = new Map((custos.data ?? []).map((c) => [c.product_id, Number(c.cost_cents)]));
      return (prods.data ?? []).map((p) => ({
        id: p.id,
        kind: p.kind as ProductKind,
        name: p.name,
        sku: p.sku,
        categoryId: p.category_id,
        categoryName: (p.category_id && nomeCat.get(p.category_id)) || '',
        unit: p.unit as Unit,
        priceCents: Number(p.price_cents),
        costCents: custo.has(p.id) ? custo.get(p.id)! : null,
        minStock: Number(p.min_stock),
        photoUrl: p.photo_url,
        description: p.description,
        trackStock: p.track_stock,
        active: p.active,
        stock: saldo.get(p.id) ?? 0,
        createdAt: p.created_at,
        updatedAt: p.updated_at,
      }));
    },
  });
}

export function useCategories() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['categories', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<Category[]> => {
      const { data, error } = await client
        .from('categories')
        .select('id, name, kind, active')
        .eq('company_id', companyId!)
        .order('name');
      if (error) fail(error);
      return (data ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        kind: c.kind as ProductKind,
        active: c.active,
      }));
    },
  });
}

const norm = (s: string) =>
  s.trim().replace(/\s+/g, ' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function invalidarCatalogo(
  queryClient: ReturnType<typeof useQueryClient>,
  companyId: string | null,
) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['products', companyId] }),
    queryClient.invalidateQueries({ queryKey: ['categories', companyId] }),
    queryClient.invalidateQueries({ queryKey: ['stock-movements'] }),
  ]);
}

/** Cria ou edita produto. Categoria por nome: usa a existente ou cria. No cadastro, lança o saldo inicial. */
export function useSaveProduct() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({
      id,
      values,
      photoUrl,
      withCost = true,
    }: {
      id?: string;
      values: ProductValues;
      photoUrl?: string | null;
      /** false quando a pessoa não vê custo: o custo gravado não é tocado. */
      withCost?: boolean;
    }) => {
      if (!companyId) throw new DataError('Escolha uma empresa primeiro.');
      let categoryId: string | null = null;
      const nomeCategoria = values.categoryName.trim().replace(/\s+/g, ' ');
      if (nomeCategoria) {
        const { data: cats, error } = await client
          .from('categories')
          .select('id, name')
          .eq('company_id', companyId)
          .eq('kind', values.kind);
        if (error) fail(error);
        categoryId = (cats ?? []).find((c) => norm(c.name) === norm(nomeCategoria))?.id ?? null;
        if (!categoryId) {
          const nova = await client
            .from('categories')
            .insert({ company_id: companyId, name: nomeCategoria, kind: values.kind })
            .select('id')
            .single();
          if (nova.error) fail(nova.error, { duplicate: 'Essa categoria já existe.' });
          categoryId = nova.data.id;
        }
      }
      const trackStock = values.kind === 'service' ? false : values.trackStock;
      const linha = {
        kind: values.kind,
        name: values.name.trim(),
        sku: values.sku.trim() || null,
        category_id: categoryId,
        unit: values.unit,
        price_cents: values.priceCents,
        ...(withCost ? { cost_cents: values.costCents } : {}),
        min_stock: values.minStock,
        description: values.description.trim() || null,
        track_stock: trackStock,
        ...(photoUrl !== undefined ? { photo_url: photoUrl } : {}),
      };
      const dup = { duplicate: 'Já existe um item com esse código.' };
      if (id) {
        const { error } = await client.from('products').update(linha).eq('id', id);
        if (error) fail(error, dup);
        return id;
      }
      const { data, error } = await client
        .from('products')
        .insert({ ...linha, company_id: companyId })
        .select('id')
        .single();
      if (error) fail(error, dup);
      if (trackStock && values.initialStock > 0) {
        const saldo = await client.rpc('set_initial_stock', {
          p_product: data.id,
          p_quantity: values.initialStock,
        });
        if (saldo.error) fail(saldo.error);
      }
      return data.id;
    },
    onSuccess: () => invalidarCatalogo(queryClient, companyId),
  });
}

export function useSetProductActive() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, active: ativo }: { id: string; active: boolean }) => {
      const { error } = await client.from('products').update({ active: ativo }).eq('id', id);
      if (error) fail(error);
    },
    onSuccess: () => invalidarCatalogo(queryClient, active?.id ?? null),
  });
}

/** Exclui item sem histórico. Com movimento, o banco recusa e a mensagem pede para inativar. */
export function useDeleteProduct() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await client.from('products').delete().eq('id', id);
      if (error)
        fail(error, { inUse: 'Este item já tem vendas ou movimentos. Inative em vez de excluir.' });
    },
    onSuccess: () => invalidarCatalogo(queryClient, active?.id ?? null),
  });
}

export function useRenameCategory() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const { error } = await client.from('categories').update({ name: name.trim() }).eq('id', id);
      if (error) fail(error, { duplicate: 'Já existe uma categoria com esse nome.' });
    },
    onSuccess: () => invalidarCatalogo(queryClient, active?.id ?? null),
  });
}

export function useDeleteCategory() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await client.from('categories').delete().eq('id', id);
      if (error) fail(error);
    },
    onSuccess: () => invalidarCatalogo(queryClient, active?.id ?? null),
  });
}

/** Envia a foto do produto para o Storage (pasta da empresa) e devolve a URL pública. */
export function useUploadProductPhoto() {
  const { client, active } = useCompany();
  return useMutation({
    mutationFn: async ({
      body,
      contentType,
    }: {
      body: Blob | ArrayBuffer;
      contentType: 'image/jpeg' | 'image/png' | 'image/webp';
    }) => {
      if (!active) throw new DataError('Escolha uma empresa primeiro.');
      const ext = contentType.split('/')[1];
      const nome = `${active.id}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
      const { error } = await client.storage
        .from('product-photos')
        .upload(nome, body, { contentType, upsert: false });
      if (error)
        throw new DataError('Não deu para enviar a foto. Use JPG, PNG ou WEBP de até 5 MB.');
      return client.storage.from('product-photos').getPublicUrl(nome).data.publicUrl;
    },
  });
}
