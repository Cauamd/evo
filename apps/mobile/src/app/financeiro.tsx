import { isoDay } from '@evo/core';
import { useExpenses, useFeature, usePermissions, useUnitScope, type Expense } from '@evo/data';
import { useLocalSearchParams } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { SemAcesso, TelaBloqueada } from '@/ui/casca/Liberar';
import { Page } from '@/ui/casca/Page';
import { Botao, Chips, ErroTela, ListaSkeleton, SeletorMes } from '@/ui/evo';
import { Despesas, FichaDespesa } from '@/ui/financeiro/Despesas';
import { Dre } from '@/ui/financeiro/Dre';
import { Fluxo } from '@/ui/financeiro/Fluxo';

type Aba = 'dre' | 'fluxo' | 'despesas';

/** DRE, fluxo de caixa e despesas. Deluxe, só o dono. */
export default function Financeiro() {
  const { aba: inicial } = useLocalSearchParams<{ aba?: string }>();
  const { isOwner } = usePermissions();
  const permitido = useFeature('dre-fluxo');
  const escopo = useUnitScope();
  const hoje = isoDay();
  const [aba, setAba] = useState<Aba>(inicial === 'fluxo' || inicial === 'despesas' ? inicial : 'dre');
  const [mes, setMes] = useState(hoje.slice(0, 7));
  const [ficha, setFicha] = useState<{ chave: number; aberta: boolean; despesa: Expense | null }>({ chave: 0, aberta: false, despesa: null });
  const despesas = useExpenses(isOwner && permitido);
  if (!isOwner) return <SemAcesso titulo="Financeiro" />;
  if (!permitido) return <TelaBloqueada titulo="Financeiro" recurso="dre-fluxo" />;

  const lista = (despesas.data ?? []).filter((e) => !escopo.unitId || !e.unitId || e.unitId === escopo.unitId);
  const abrir = (despesa: Expense | null) => setFicha((f) => ({ chave: f.chave + 1, aberta: true, despesa }));

  return (
    <Page
      titulo="Financeiro"
      sub={escopo.unit && aba !== 'fluxo' ? escopo.unit.name : undefined}
      voltar
      sticky={
        <Chips
          rotulo="Seções do financeiro"
          valor={aba}
          onChange={setAba}
          opcoes={[
            { id: 'dre', rotulo: 'DRE' },
            { id: 'fluxo', rotulo: 'Fluxo de caixa' },
            { id: 'despesas', rotulo: 'Despesas', contagem: lista.length },
          ]}
        />
      }
      rodapeFixo={aba === 'despesas' ? <Botao titulo="Nova despesa" tamanho="lg" cheio icone={Plus} onPress={() => abrir(null)} /> : undefined}>
      <View className="gap-4">
        {aba !== 'despesas' ? <SeletorMes valor={mes} onChange={setMes} hoje={hoje} /> : null}
        {aba === 'dre' ? <Dre mes={mes} /> : null}
        {aba === 'fluxo' ? <Fluxo key={mes} mes={mes} /> : null}
        {aba === 'despesas' ? (
          despesas.isLoading ? (
            <ListaSkeleton />
          ) : despesas.isError ? (
            <ErroTela texto="Não deu para carregar as despesas." onTentar={() => void despesas.refetch()} />
          ) : (
            <Despesas lista={lista} aoEditar={abrir} />
          )
        ) : null}
      </View>
      <FichaDespesa key={ficha.chave} aberta={ficha.aberta} despesa={ficha.despesa} aoFechar={() => setFicha((f) => ({ ...f, aberta: false }))} />
    </Page>
  );
}
