import { Redirect } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { Botao, Campo, Card, Chips, Texto } from '@/ui/evo';

/** Tela de teste do `Page` (título que encolhe, folha lavanda, busca fixa, barra fixa). Só em desenvolvimento. */
export default function PaginaDeTeste() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Exemplo />;
}

function Exemplo() {
  const [periodo, setPeriodo] = useState<'hoje' | 'sete' | 'mes'>('hoje');
  const [busca, setBusca] = useState('');
  return (
    <Page
      titulo="Vendas"
      sub="do mês"
      voltar
      hero={
        <Chips
          rotulo="Período"
          valor={periodo}
          onChange={setPeriodo}
          opcoes={[
            { id: 'hoje', rotulo: 'Hoje' },
            { id: 'sete', rotulo: '7 dias' },
            { id: 'mes', rotulo: 'Mês' },
          ]}
        />
      }
      sticky={<Campo rotulo="Buscar" placeholder="Cliente ou produto" value={busca} onChangeText={setBusca} />}
      rodapeFixo={
        <View className="flex-row items-center justify-between gap-3 rounded-card bg-surface-2 p-3">
          <View>
            <Texto v="legenda" cor="lavSuave">
              Total
            </Texto>
            <Texto v="dado" cor="lavClara" style={{ fontSize: 18 }}>
              R$ 1.234,56
            </Texto>
          </View>
          <Botao titulo="Nova venda" onPress={() => undefined} />
        </View>
      }>
      <View className="gap-3">
        {Array.from({ length: 20 }, (_, i) => (
          <Card key={i}>
            <Texto v="h4">Venda {i + 1}</Texto>
            <Texto v="legenda" cor="inkSoft">
              Role para ver o título grande encolher e a busca grudar no alto da folha.
            </Texto>
          </Card>
        ))}
      </View>
    </Page>
  );
}
