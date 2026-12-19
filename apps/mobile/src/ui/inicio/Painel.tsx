import { FUNNEL_STAGES, formatQuantity, formatBRL } from '@evo/core';
import { useCustomers } from '@evo/data';
import { useRouter } from 'expo-router';
import { Boxes, ChevronRight, KanbanSquare, type LucideIcon } from 'lucide-react-native';
import { Children, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { rota } from '@/lib/ir';
import { Card, Icone, Lucro, Rosca, Texto } from '@/ui/evo';

/** Indicadores que passam de lado, com os pontinhos de posição embaixo. */
export function Carrossel({ largura, children }: { largura: number; children: ReactNode }) {
  const [atual, setAtual] = useState(0);
  const itens = Children.toArray(children);
  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={largura + 12}
        decelerationRate="fast"
        scrollEventThrottle={32}
        onScroll={(e) => {
          const { contentOffset: o, contentSize: t, layoutMeasurement: v } = e.nativeEvent;
          // No fim da rolagem o último cartão não encosta na esquerda: conta como o último mesmo assim.
          const i = o.x + v.width >= t.width - 8 ? itens.length - 1 : Math.round(o.x / (largura + 12));
          if (i !== atual) setAtual(Math.max(0, Math.min(itens.length - 1, i)));
        }}
        className="-mx-4"
        contentContainerClassName="gap-3 px-4 pb-1"
        accessibilityLabel="Indicadores">
        {itens}
      </ScrollView>
      {itens.length > 1 ? (
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden className="mt-3 flex-row justify-center gap-1.5">
          {itens.map((_, i) => (
            <View key={i} className={`h-1.5 rounded-full ${i === atual ? 'w-5 bg-indigo' : 'w-1.5 bg-indigo/25'}`} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Atalho({ titulo, detalhe, icone, atencao, onPress }: { titulo: string; detalhe: string; icone: LucideIcon; atencao?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${titulo}: ${detalhe}`} onPress={onPress} className="flex-1 active:opacity-80">
      <Card style={{ minHeight: 104 }} className="justify-between">
        <View className="flex-row items-center justify-between">
          <Icone icone={icone} tamanho={24} cor="indigo" />
          <Icone icone={ChevronRight} tamanho={20} cor="inkSoft" />
        </View>
        <View>
          <Texto v="corpo" peso={500} style={{ fontSize: 15 }}>
            {titulo}
          </Texto>
          <Texto v="legenda" cor={atencao ? 'avisoInk' : 'inkSoft'}>
            {detalhe}
          </Texto>
        </View>
      </Card>
    </Pressable>
  );
}

/** Dois atalhos grandes: o que está acabando e quantos clientes há em cada etapa. */
export function AtalhosRapidos({ acabando, funil }: { acabando: number | null; funil: boolean }) {
  const router = useRouter();
  const { data: clientes = [] } = useCustomers();
  if (acabando === null && !funil) return null;
  const ativos = clientes.filter((c) => c.active);
  return (
    <View className="flex-row gap-3">
      {acabando !== null ? <Atalho titulo="Estoque" detalhe={acabando ? `${acabando} acabando` : 'Tudo em dia'} atencao={acabando > 0} icone={Boxes} onPress={() => router.push(rota(acabando ? '/produtos?filtro=baixo' : '/estoque'))} /> : null}
      {funil ? <Atalho titulo="Funil" detalhe={FUNNEL_STAGES.map((s) => ativos.filter((c) => c.stage === s.value).length).join(' · ')} icone={KanbanSquare} onPress={() => router.push(rota('/funil'))} /> : null}
    </View>
  );
}

/** Os cinco mais vendidos do ano, com quantidade, valor e (para quem vê custo) lucro. */
export function MaisVendidos({ itens }: { itens: { productId: string; name: string; quantity: number; totalCents: number; costCents: number | null }[] }) {
  return (
    <Card className="p-0">
      {itens.length === 0 ? (
        <Texto v="legenda" cor="inkSoft" className="p-6 text-center">
          Sem vendas neste ano ainda.
        </Texto>
      ) : (
        itens.map((p, i) => (
          <View key={p.productId} className={`flex-row items-center gap-3 px-4 py-3 ${i ? 'border-t border-line-light' : ''}`}>
            <View className="h-8 w-8 items-center justify-center rounded-full bg-lav-clara">
              <Texto v="dado" cor="indigo" style={{ fontSize: 13 }}>
                {i + 1}
              </Texto>
            </View>
            <View className="min-w-0 flex-1">
              <Texto v="corpo" numberOfLines={1} style={{ fontSize: 15 }}>
                {p.name}
              </Texto>
              <Texto v="legenda" cor="inkSoft">
                {formatQuantity(p.quantity, 'un')} · {formatBRL(p.totalCents)}
              </Texto>
            </View>
            {p.costCents !== null ? <Lucro vendidoCents={p.totalCents} custoCents={p.costCents} empilhado /> : null}
          </View>
        ))
      )}
    </Card>
  );
}

/** Vendas do ano por categoria: as quatro maiores e o resto somado. */
export function PorCategoria({ categorias }: { categorias: { name: string; totalCents: number }[] }) {
  const ordem = [...categorias].filter((c) => c.totalCents > 0).sort((a, b) => b.totalCents - a.totalCents);
  const dados = (ordem.length <= 5 ? ordem : [...ordem.slice(0, 4), { name: 'Outras', totalCents: ordem.slice(4).reduce((s, c) => s + c.totalCents, 0) }]).map((c) => ({ nome: c.name, valor: c.totalCents }));
  return (
    <Card>
      {dados.length ? (
        <Rosca dados={dados} centro="vendido" />
      ) : (
        <Texto v="legenda" cor="inkSoft" className="py-6 text-center">
          Sem vendas neste ano ainda.
        </Texto>
      )}
    </Card>
  );
}
