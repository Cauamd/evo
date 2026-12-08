import { formatBRL, formatDate, formatDateTime, formatQuantity } from '@evo/core';
import { useCancelPurchase, useModules, usePermissions, usePurchases, useProducts, useReceivePurchase, useSetPurchasePaid } from '@evo/data';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Aviso, Botao, Campo, Carregando } from '@/ui/primitives';
import { ErroCarregar, Interruptor, Selo, Tela } from '@/ui/kit';

export default function DetalheCompra() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: compras, isLoading, isError, refetch } = usePurchases();
  const { data: produtos = [] } = useProducts();
  const { can, loading: permLoading } = usePermissions();
  const { has } = useModules();
  const receber = useReceivePurchase();
  const pagar = useSetPurchasePaid();
  const cancelar = useCancelPurchase();
  const [recebendo, setRecebendo] = useState(false);
  const [atualizarCusto, setAtualizarCusto] = useState(true);
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  const p = compras?.find((c) => c.id === id);

  if (isLoading || permLoading) return <Carregando />;
  if (!can('see_costs') || isError || !p)
    return (
      <Tela titulo="Compra">
        <ErroCarregar texto={isError || can('see_costs') ? 'Não deu para abrir a compra.' : 'Só quem vê custos abre compras.'} onTentar={() => void refetch()} />
      </Tela>
    );

  const cancelada = p.status === 'canceled';
  const estoqueLigado = has('stock');
  const falha = (e: unknown, padrao: string) => setErro(e instanceof Error ? e.message : padrao);

  const confirmarRecebimento = async () => {
    setErro(null);
    try {
      await receber.mutateAsync({ id: p.id, updateCost: atualizarCusto });
      setRecebendo(false);
    } catch (e) {
      falha(e, 'Não deu para registrar o recebimento.');
    }
  };

  const alternarPago = async () => {
    setErro(null);
    try {
      await pagar.mutateAsync({ id: p.id, paid: !p.paidAt });
    } catch (e) {
      falha(e, 'Não deu para atualizar o pagamento.');
    }
  };

  const confirmarCancelamento = async () => {
    if (motivo.trim().length < 3) return setErro('Escreva o motivo do cancelamento.');
    setErro(null);
    try {
      await cancelar.mutateAsync({ id: p.id, reason: motivo.trim() });
      setCancelando(false);
    } catch (e) {
      falha(e, 'Não deu para cancelar a compra.');
    }
  };

  return (
    <Tela titulo={`Compra #${p.number}`}>
      <ScrollView contentContainerClassName="gap-4 px-4 pb-12" keyboardShouldPersistTaps="handled">
        <View className="gap-2 rounded-dd bg-surface-1 p-4">
          <Text className="text-[13px] text-lav-suave">{p.supplierName ?? 'Sem fornecedor'} · {formatDate(p.purchasedAt)}</Text>
          <Text className="text-[30px] font-bold text-lav-clara">{formatBRL(p.totalCents)}</Text>
          <View className="flex-row flex-wrap gap-2">
            {cancelada ? <Selo texto="Cancelada" tom="neutro" /> : null}
            {!cancelada ? <Selo texto={p.receivedAt ? 'Recebida' : 'A receber'} tom={p.receivedAt ? 'sucesso' : 'aviso'} /> : null}
            {!cancelada ? <Selo texto={p.paidAt ? 'Paga' : 'A pagar'} tom={p.paidAt ? 'sucesso' : 'aviso'} /> : null}
          </View>
          <Text className="text-[13px] text-lav-suave">
            {p.paymentMethod ?? 'Sem forma de pagamento'}
            {p.installments && p.installments > 1 ? ` em ${p.installments}x` : ''}
            {p.dueDate && !p.paidAt ? ` · vence em ${formatDate(p.dueDate)}` : ''}
          </Text>
          {p.receivedAt ? <Text className="text-[13px] text-lav-suave">Recebida em {formatDateTime(p.receivedAt)}</Text> : null}
          {cancelada && p.cancelReason ? <Text className="text-[13px] text-lav-suave">Motivo: {p.cancelReason}</Text> : null}
        </View>

        {erro ? <Aviso tom="erro" texto={erro} /> : null}

        <Text accessibilityRole="header" className="text-[13px] font-semibold uppercase tracking-wide text-lav-suave/70">
          Itens
        </Text>
        {p.items.map((i) => {
          const prod = i.productId ? produtos.find((x) => x.id === i.productId) : undefined;
          return (
            <View key={i.id} className="flex-row items-center gap-3 border-b border-border-strong/60 py-3">
              <View className="flex-1">
                <Text className="text-[16px] text-lav-clara">{prod?.name ?? i.description}</Text>
                <Text className="text-[13px] text-lav-suave">
                  {formatQuantity(i.quantity, prod?.unit ?? 'un')} × {formatBRL(i.unitCostCents)}
                </Text>
              </View>
              <Text className="text-[15px] font-semibold text-lav-clara">{formatBRL(i.totalCents)}</Text>
            </View>
          );
        })}

        {!cancelada ? (
          cancelando ? (
            <View className="gap-3 rounded-dd border border-border-strong p-3">
              <Text className="text-[15px] text-lav-clara">
                A compra fica no histórico como cancelada{p.receivedAt && estoqueLigado ? ' e o estoque que entrou é estornado' : ''}.
              </Text>
              <Campo rotulo="Motivo" value={motivo} onChangeText={setMotivo} autoFocus />
              <Botao titulo="Cancelar compra" onPress={() => void confirmarCancelamento()} carregando={cancelar.isPending} />
              <Botao titulo="Voltar" variante="secundario" onPress={() => (setCancelando(false), setErro(null))} />
            </View>
          ) : recebendo ? (
            <View className="gap-3 rounded-dd border border-border-strong p-3">
              <Text className="text-[15px] text-lav-clara">{estoqueLigado ? 'Os itens entram no estoque agora.' : 'Registra que a mercadoria chegou.'}</Text>
              {estoqueLigado ? <Interruptor rotulo="Atualizar o custo dos produtos" dica="Usa o custo médio entre o que já tinha e o que chegou." valor={atualizarCusto} onChange={setAtualizarCusto} /> : null}
              <Botao titulo="Confirmar recebimento" onPress={() => void confirmarRecebimento()} carregando={receber.isPending} />
              <Botao titulo="Voltar" variante="secundario" onPress={() => setRecebendo(false)} />
            </View>
          ) : (
            <View className="gap-3">
              {!p.receivedAt ? <Botao titulo="Recebi a mercadoria" onPress={() => (setRecebendo(true), setErro(null))} /> : null}
              <Botao titulo={p.paidAt ? 'Voltar para “a pagar”' : 'Marcar como paga'} variante={p.receivedAt ? 'primario' : 'secundario'} onPress={() => void alternarPago()} carregando={pagar.isPending} />
              <Botao titulo="Cancelar compra" variante="secundario" onPress={() => (setCancelando(true), setErro(null))} />
            </View>
          )
        ) : null}
      </ScrollView>
    </Tela>
  );
}
