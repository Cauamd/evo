import { MODULES, activeDependents, missingDependencies, type ModuleKey } from '@evo/core';
import { AuthError, useCompany, useModules, useSetModule } from '@evo/data';
import { useState } from 'react';
import { View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Card, ErroTela, Interruptor, Skeleton, Texto } from '@/ui/evo';

/** Módulos que ainda não têm tela no app: ligam e desligam aqui, mas são usados na web (F3). */
const SO_NA_WEB = new Set<ModuleKey>(['payroll']);

/** Liga e desliga módulos. Só o dono muda; desligar não apaga dados. */
export default function Modulos() {
  const { active } = useCompany();
  const { modules, loading, error, refetch } = useModules();
  const mudar = useSetModule();
  const [mensagem, setMensagem] = useState('');
  const dono = active?.role === 'owner';

  const alternar = (key: ModuleKey, ligar: boolean) => {
    setMensagem('');
    mudar.mutate({ key, enabled: ligar }, { onError: (e) => setMensagem(e instanceof AuthError ? e.message : 'Não deu para mudar o módulo agora.') });
  };

  return (
    <Page titulo="Módulos" voltar>
      <View className="gap-4">
        <Texto v="corpo" cor="inkSoft">
          {dono ? 'Escolha o que aparece no menu. Desligar não apaga nada.' : 'Só o dono da empresa liga e desliga módulos.'}
        </Texto>
        {mensagem ? <Aviso tom="erro" texto={mensagem} /> : null}
        {loading ? <Skeleton className="h-40 rounded-card" /> : null}
        {error ? <ErroTela texto="Não deu para carregar os módulos agora." onTentar={refetch} /> : null}
        {!loading && !error ? (
          <Card className="py-1">
            {MODULES.map((m, i) => {
              const ligado = modules.includes(m.key);
              const falta = ligado ? [] : missingDependencies(m.key, modules);
              const dependentes = ligado ? activeDependents(m.key, modules) : [];
              const bloqueado = falta.length > 0 || dependentes.length > 0;
              const dica = falta.length ? `Ligue antes: ${falta.map((f) => f.label).join(', ')}` : dependentes.length ? `Em uso por: ${dependentes.map((d) => d.label).join(', ')}` : SO_NA_WEB.has(m.key) ? `${m.description} Por enquanto, só no Evo pelo computador.` : m.description;
              return (
                <View key={m.key} className={i > 0 ? 'border-t border-line-light' : ''}>
                  <Interruptor rotulo={m.label} dica={dica} valor={ligado} desabilitado={!dono || bloqueado || mudar.isPending} onChange={(v) => alternar(m.key, v)} />
                </View>
              );
            })}
          </Card>
        ) : null}
        {!dono ? <Botao titulo="Entendi" variante="fantasma" onPress={() => undefined} /> : null}
      </View>
    </Page>
  );
}
