import type { RecipeLine } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { DataError, fail } from './errors';

/** Fichas técnicas da empresa: produto vendido -> o que vai em uma unidade. */
export function useRecipes() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['recipes', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<Map<string, RecipeLine[]>> => {
      const { data, error } = await client
        .from('recipe_items')
        .select('product_id, supply_id, quantity')
        .eq('company_id', companyId!)
        .order('created_at');
      if (error) fail(error);
      const porProduto = new Map<string, RecipeLine[]>();
      for (const r of data ?? []) {
        const lista = porProduto.get(r.product_id) ?? [];
        lista.push({ supplyId: r.supply_id, quantity: Number(r.quantity) });
        porProduto.set(r.product_id, lista);
      }
      return porProduto;
    },
  });
}

/** Troca a ficha do produto (lista vazia remove a ficha). */
export function useSaveRecipe() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({ productId, lines }: { productId: string; lines: RecipeLine[] }) => {
      if (!companyId) throw new DataError('Escolha uma empresa primeiro.');
      const { error } = await client.rpc('set_recipe', {
        p_product: productId,
        p_items: lines.map((l) => ({ supply_id: l.supplyId, quantity: l.quantity })),
      });
      if (error) fail(error);
    },
    onSuccess: () =>
      Promise.all(
        ['recipes', 'products', 'sale-costs'].map((k) =>
          queryClient.invalidateQueries({ queryKey: [k, companyId] }),
        ),
      ),
  });
}
