import {
  activeDependents,
  isModuleKey,
  missingDependencies,
  moduleInfo,
  type ModuleKey,
} from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { AuthError } from './auth';
import { useCompany } from './company';

/** Chaves dos módulos ativos da empresa em uso. */
export function useModules() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  const query = useQuery({
    queryKey: ['modules', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<ModuleKey[]> => {
      const { data, error } = await client
        .from('company_modules')
        .select('module_key')
        .eq('company_id', companyId!);
      if (error)
        throw new AuthError('Não deu para carregar os módulos agora. Tente de novo em instantes.');
      return (data ?? []).map((r) => r.module_key).filter(isModuleKey);
    },
  });
  const keys = query.data ?? [];
  return {
    modules: keys,
    loading: !!companyId && query.isLoading,
    error: query.isError,
    refetch: () => void query.refetch(),
    has: (key: ModuleKey) => keys.includes(key),
  };
}

function nomes(keys: { label: string }[]) {
  return keys.map((k) => k.label).join(', ');
}

/** Liga ou desliga um módulo (só o dono). Desligar não apaga dados. */
export function useSetModule() {
  const { client, active } = useCompany();
  const { modules } = useModules();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async ({ key, enabled }: { key: ModuleKey; enabled: boolean }) => {
      if (!companyId) throw new AuthError('Escolha uma empresa primeiro.');
      // Avisa em português antes de ir ao banco (que também recusa).
      if (enabled) {
        const falta = missingDependencies(key, modules);
        if (falta.length)
          throw new AuthError(
            `Ligue antes: ${nomes(falta)}. ${moduleInfo(key)?.label} depende disso.`,
          );
      } else {
        const dependentes = activeDependents(key, modules);
        if (dependentes.length)
          throw new AuthError(
            `Desligue antes: ${nomes(dependentes)}. Dependem de ${moduleInfo(key)?.label}.`,
          );
      }
      const { error } = await client.rpc('set_company_module', {
        p_company: companyId,
        p_key: key,
        p_enabled: enabled,
      });
      if (error) {
        if (error.code === '42501')
          throw new AuthError('Só o dono da empresa pode ligar ou desligar módulos.');
        throw new AuthError('Não deu para mudar o módulo agora. Tente de novo em instantes.');
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['modules', companyId] }),
  });
}
