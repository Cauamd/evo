import { parseVariant, variantName, type ProductKind, type ProductValues, type Unit, type Variant } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { fail, DataError } from './errors';
import { useUnitScope, useWorkingUnitId } from './units';

export const PRODUCT_COLUMNS =
  'id, company_id, kind, name, sku, barcode, category_id, unit, price_cents, min_stock, photo_url, description, track_stock, active, parent_id, variant, created_at, updated_at';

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
  barcode: string | null;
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
  /** Modelo de que esta variação faz parte (null = produto comum ou o próprio modelo). */
  parentId: string | null;
  /** Tamanho e/ou cor, só nas variações. */
  variant: Variant | null;
  /** Saldo atual (soma dos movimentos). */
  stock: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * O que dá para vender: ativo, não é insumo, e não é um modelo que tem variação ativa (vende-se a variação).
 */
export function sellableProducts(products: Product[]): Product[] {
  const modelos = new Set(products.filter((p) => p.parentId && p.active).map((p) => p.parentId));
  return products.filter((p) => p.active && p.kind !== 'supply' && !modelos.has(p.id));
}

/**
 * Produtos, insumos e serviços da empresa com categoria, saldo e (se puder) custo.
 * Com `paraVenda`, em "Todas" o saldo é o da unidade principal, que é de onde a venda baixa (a lista de venda não soma as unidades).
 */
export function useProducts(opcoes?: { paraVenda?: boolean }) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  // Com uma unidade escolhida no seletor, o saldo mostrado é o dela (F4 T4); em "todas", o total.
  const escopo = useUnitScope();
  const trabalho = useWorkingUnitId();
  const usaUnidadeDeTrabalho = !!opcoes?.paraVenda && escopo.multi;
  const unidade = usaUnidadeDeTrabalho ? trabalho.unitId : escopo.unitId;
  return useQuery({
    queryKey: ['products', companyId, unidade],
    enabled: !!companyId && !escopo.loading && !(usaUnidadeDeTrabalho && trabalho.loading),
    queryFn: async (): Promise<Product[]> => {
      const [prods, cats, saldos, custos] = await Promise.all([
        client.from('products').select(PRODUCT_COLUMNS).eq('company_id', companyId!).order('name'),
        client.from('categories').select('id, name, kind, active').eq('company_id', companyId!),
        unidade
          ? client.from('unit_stock_levels').select('product_id, quantity').eq('company_id', companyId!).eq('unit_id', unidade)
          : client.from('stock_levels').select('product_id, quantity').eq('company_id', companyId!),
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
        barcode: p.barcode,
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
        parentId: p.parent_id,
        variant: parseVariant(p.variant),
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
        ...(values.barcode !== undefined ? { barcode: values.barcode.trim() || null } : {}),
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

export interface NewVariation {
  tamanho: string;
  cor: string;
  priceCents: number;
  costCents: number;
  initialStock: number;
}

/**
 * Cria variações (produtos filhos) de um modelo. Cada uma herda unidade, categoria, mínimo e controle de
 * estoque do modelo e tem preço, custo e saldo inicial próprios. Para na primeira que o banco recusar
 * (ex.: combinação repetida) e diz qual foi; as anteriores ficam criadas.
 */
export function useSaveVariations() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({
      parent,
      rows,
      withCost = true,
    }: {
      parent: Product;
      rows: NewVariation[];
      withCost?: boolean;
    }) => {
      if (!companyId) throw new DataError('Escolha uma empresa primeiro.');
      let feitas = 0;
      for (const r of rows) {
        const variant: Variant = {
          ...(r.tamanho.trim() ? { tamanho: r.tamanho.trim() } : {}),
          ...(r.cor.trim() ? { cor: r.cor.trim() } : {}),
        };
        const nome = variantName(parent.name, variant);
        const ins = await client
          .from('products')
          .insert({
            company_id: companyId,
            kind: 'product',
            name: nome,
            unit: parent.unit,
            category_id: parent.categoryId,
            price_cents: r.priceCents,
            ...(withCost ? { cost_cents: r.costCents } : {}),
            min_stock: parent.minStock,
            track_stock: parent.trackStock,
            parent_id: parent.id,
            variant: variant as never,
          })
          .select('id')
          .single();
        if (ins.error)
          fail(ins.error, {
            duplicate: `Já existe a variação ${nome}.${feitas ? ` As ${feitas} anteriores foram criadas.` : ''}`,
          });
        if (parent.trackStock && r.initialStock > 0) {
          const saldo = await client.rpc('set_initial_stock', {
            p_product: ins.data.id,
            p_quantity: r.initialStock,
          });
          if (saldo.error) fail(saldo.error);
        }
        feitas += 1;
      }
      return feitas;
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
