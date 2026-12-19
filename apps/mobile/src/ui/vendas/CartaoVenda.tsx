import { formatBRL, formatDate, formatQuantity, paymentLabel } from '@evo/core';
import type { Sale } from '@evo/data';
import { useRouter } from 'expo-router';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { rota } from '@/lib/ir';
import { Card, Icone, Lucro, MiniBotao, Selo, Texto } from '@/ui/evo';

/** Parte no fiado que ainda falta receber. */
export const fiadoAberto = (s: Sale) => (s.status === 'confirmed' ? s.payments.find((p) => p.method === 'store_credit' && !p.paidAt) : undefined);
/** "2 un. Camiseta, 1 un. Boné" */
export const resumoItens = (s: Sale) => s.items.map((i) => `${formatQuantity(i.quantity, i.unit)} ${i.description}`).join(', ');

export function SeloVenda({ venda }: { venda: Sale }) {
  if (venda.status === 'canceled') return <Selo texto="Cancelada" tom="erro" />;
  return fiadoAberto(venda) ? <Selo texto="A receber" tom="aviso" /> : null;
}

/** Venda na lista: toque abre os itens ali mesmo; "Ver venda" leva ao comprovante e ao cancelamento. */
export function CartaoVenda({ venda: s, custoCents }: { venda: Sale; custoCents?: number }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const cancelada = s.status === 'canceled';
  const aberta = fiadoAberto(s);
  return (
    <Card className={`p-0 ${cancelada ? 'opacity-60' : ''}`}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: aberto }} accessibilityLabel={`Venda ${s.number}, ${s.customerName ?? 'sem cliente'}, ${formatBRL(s.totalCents)}${cancelada ? ', cancelada' : aberta ? ', a receber' : ''}`} onPress={() => setAberto(!aberto)} className="flex-row items-start gap-3 rounded-card p-4 active:bg-lav-clara">
        <View className="min-w-0 flex-1">
          <View className="flex-row flex-wrap items-center gap-2">
            <Texto v="tag" cor="inkSoft">
              #{s.number} · {formatDate(s.soldAt)}
            </Texto>
            <SeloVenda venda={s} />
          </View>
          <Texto v="corpo" peso={500} numberOfLines={1} className="mt-1">
            {s.customerName ?? 'Sem cliente'}
          </Texto>
          <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
            {resumoItens(s)}
          </Texto>
        </View>
        <View className="items-end">
          <Texto v="dado" peso={500} style={cancelada ? { textDecorationLine: 'line-through' } : undefined}>
            {formatBRL(s.totalCents)}
          </Texto>
          {custoCents !== undefined && !cancelada ? <Lucro vendidoCents={s.totalCents} custoCents={custoCents} /> : null}
          <View className="mt-1">
            <Icone icone={aberto ? ChevronUp : ChevronDown} tamanho={20} cor="inkSoft" />
          </View>
        </View>
      </Pressable>
      {aberto ? (
        <View className="mx-4 border-t border-line-light pb-4">
          {s.items.map((i) => (
            <View key={i.id} className="flex-row items-center justify-between gap-3 border-b border-line-light py-2.5">
              <View className="min-w-0 flex-1">
                <Texto v="corpo" numberOfLines={1} style={{ fontSize: 14 }}>
                  {i.description}
                </Texto>
                <Texto v="legenda" cor="inkSoft">
                  {formatQuantity(i.quantity, i.unit)} × {formatBRL(i.unitPriceCents)}
                </Texto>
              </View>
              <Texto v="dado" style={{ fontSize: 14 }}>
                {formatBRL(i.totalCents)}
              </Texto>
            </View>
          ))}
          <Texto v="legenda" cor="inkSoft" className="mt-2.5">
            {[...new Set(s.payments.map((p) => paymentLabel(p.method)))].join(' + ')}
            {aberta?.dueDate ? ` · vence ${formatDate(aberta.dueDate)}` : ''}
          </Texto>
          <View className="mt-3 flex-row flex-wrap gap-2">
            {aberta ? <MiniBotao titulo="Receber" tom="cheio" rotulo={`Receber a venda ${s.number}`} onPress={() => router.push(rota(`/receber/${aberta.id}`))} /> : null}
            <MiniBotao titulo="Ver venda" rotulo={`Ver a venda ${s.number}`} onPress={() => router.push(rota(`/vendas/${s.id}`))} />
          </View>
        </View>
      ) : null}
    </Card>
  );
}
