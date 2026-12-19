import type { CustomerImportRow, ImportKind, ProductImportRow } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { DataError, fail } from './errors';
import { useModules } from './modules';

/** Marca o fim do início guiado (só o dono). */
export function useFinishOnboarding() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async () => {
      if (!companyId) throw new DataError('Escolha uma empresa primeiro.');
      const { error } = await client.rpc('finish_onboarding', { p_company: companyId });
      if (error) fail(error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['company-profile', companyId] }),
  });
}

export interface ImportResult {
  inserted: number;
  /** Índices em relação às linhas enviadas. */
  skipped: { row: number; reason: string }[];
  errors: { row: number; message: string }[];
}

/** Envia as linhas já validadas da planilha. O banco valida de novo e pula duplicados. */
export function useImportRows() {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (
      input:
        | { kind: 'products'; rows: ProductImportRow[] }
        | { kind: 'customers'; rows: CustomerImportRow[] },
    ): Promise<ImportResult> => {
      if (!companyId) throw new DataError('Escolha uma empresa primeiro.');
      const { data, error } = await client.rpc('import_rows', {
        p_company: companyId,
        p_kind: input.kind satisfies ImportKind,
        p_rows: input.rows as never,
      });
      if (error) fail(error);
      const r = data as unknown as ImportResult;
      return { inserted: r.inserted, skipped: r.skipped ?? [], errors: r.errors ?? [] };
    },
    onSuccess: () =>
      Promise.all(
        ['products', 'categories', 'customers', 'customer-stats', 'stock-movements'].map((k) =>
          queryClient.invalidateQueries({ queryKey: [k, companyId] }),
        ),
      ),
  });
}

/** Envia o logo da empresa (só o dono) e devolve a URL pública. */
export function useUploadCompanyLogo() {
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
      const nome = `${active.id}/logo-${Date.now().toString(36)}.${contentType.split('/')[1]}`;
      const { error } = await client.storage
        .from('company-logos')
        .upload(nome, body, { contentType, upsert: false });
      if (error)
        throw new DataError('Não deu para enviar o logo. Use JPG, PNG ou WEBP de até 2 MB.');
      return client.storage.from('company-logos').getPublicUrl(nome).data.publicUrl;
    },
  });
}

export interface FirstSteps {
  /** `null` = o módulo está desligado, o passo não existe para esta empresa. */
  produto: boolean | null;
  cliente: boolean | null;
  venda: boolean | null;
  fornecedor: boolean | null;
}

/**
 * "Primeiros passos": o que a empresa já tem cadastrado, lido do banco (vale na web e no app, em qualquer aparelho).
 * Só conta linhas, sem trazer os dados.
 */
export function useFirstSteps() {
  const { client, active } = useCompany();
  const { has, modules, loading: carregandoModulos } = useModules();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['first-steps', companyId, modules],
    enabled: !!companyId && !carregandoModulos,
    queryFn: async (): Promise<FirstSteps> => {
      const existe = async (tabela: 'products' | 'customers' | 'sales' | 'suppliers', ligado: boolean) => {
        if (!ligado) return null;
        const { count, error } = await client
          .from(tabela)
          .select('id', { count: 'exact', head: true })
          .eq('company_id', companyId!);
        if (error) fail(error);
        return (count ?? 0) > 0;
      };
      const [produto, cliente, venda, fornecedor] = await Promise.all([
        existe('products', has('products')),
        existe('customers', has('customers')),
        existe('sales', has('sales')),
        existe('suppliers', has('purchases')),
      ]);
      return { produto, cliente, venda, fornecedor };
    },
  });
}
