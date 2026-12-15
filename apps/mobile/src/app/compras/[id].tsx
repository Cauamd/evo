import { formatBRL, formatDate, formatDateTime, formatQuantity } from '@evo/core';
import { useCancelPurchase, useModules, usePermissions, usePurchases, useProducts, useReceivePurchase, useSetPurchasePaid, useWritable } from '@evo/data';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Campo, Card, Confirmar, ErroTela, Interruptor, Selo, Skeleton, Texto } from '@/ui/evo';

export default function DetalheCompra() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: compras, isLoading, isError, refetch } = usePurchases();
  const { data: produtos = [] } = useProducts();
  const { can, loading: permLoading } = usePermissions();
  const escreve = useWritable();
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

  if (isLoading || permLoading)
    return (
      <Page titulo="Compra" voltar>
        <Skeleton className="h-40 rounded-card" />
      </Page>
    );
  if (!can('see_costs') || isError || !p)
    return (
      <Page titulo="Compra" voltar>
        <ErroTela texto={isError || can('see_costs') ? 'Não deu para abrir a compra.' : 'Só quem vê custos abre compras.'} onTentar={() => void refetch()} />
      </Page>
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
    <Page titulo={`Compra #${p.number}`} voltar>
      <View className="gap-4">
        <Card className="gap-2">
          <Texto v="legenda" cor="inkSoft">
            {p.supplierName ?? 'Sem fornecedor'} · {formatDate(p.purchasedAt)}
          </Texto>
          <Texto v="num" style={{ fontSize: 32, lineHeight: 36 }}>
            {formatBRL(p.totalCents)}
          </Texto>
          <View className="flex-row flex-wrap gap-2">
            {cancelada ? <Selo texto="Cancelada" tom="neutro" /> : null}
            {!cancelada ? <Selo texto={p.receivedAt ? 'Recebida' : 'A caminho'} tom={p.receivedAt ? 'sucesso' : 'aviso'} /> : null}
            {!cancelada ? <Selo texto={p.paidAt ? 'Paga' : 'A pagar'} tom={p.paidAt ? 'sucesso' : 'aviso'} /> : null}
          </View>
          <Texto v="legenda" cor="inkSoft">
            {p.paymentMethod ?? 'Sem forma de pagamento'}
            {p.installments && p.installments > 1 ? ` em ${p.installments}x` : ''}
            {p.dueDate && !p.paidAt ? ` · vence em ${formatDate(p.dueDate)}` : ''}
          </Texto>
          {p.receivedAt ? (
            <Texto v="legenda" cor="inkSoft">
              Recebida em {formatDateTime(p.receivedAt)}
            </Texto>
          ) : null}
          {cancelada && p.cancelReason ? (
            <Texto v="legenda" cor="inkSoft">
              Motivo: {p.cancelReason}
            </Texto>
          ) : null}
        </Card>

        {erro && !cancelando ? <Aviso tom="erro" texto={erro} /> : null}

        <Texto v="tag" cor="inkSoft" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
          Itens
        </Texto>
        <Card className="py-1">
          {p.items.map((i) => {
            const prod = i.productId ? produtos.find((x) => x.id === i.productId) : undefined;
            return (
              <View key={i.id} className="flex-row items-center gap-3 border-b border-line-light py-3">
                <View className="min-w-0 flex-1">
                  <Texto v="corpo">{prod?.name ?? i.description}</Texto>
                  <Texto v="legenda" cor="inkSoft">
                    {formatQuantity(i.quantity, prod?.unit ?? 'un')} × {formatBRL(i.unitCostCents)}
                  </Texto>
                </View>
                <Texto v="dado" peso={500}>
                  {formatBRL(i.totalCents)}
                </Texto>
              </View>
            );
          })}
        </Card>

        {!cancelada && escreve ? (
          <View className="gap-3">
            {!p.receivedAt ? <Botao titulo="Recebi a mercadoria" cheio tamanho="lg" onPress={() => (setRecebendo(true), setErro(null))} /> : null}
            <Botao titulo={p.paidAt ? 'Voltar para "a pagar"' : 'Marcar como paga'} variante={p.receivedAt ? 'primario' : 'secundario'} cheio tamanho={p.receivedAt ? 'lg' : 'md'} onPress={() => void alternarPago()} carregando={pagar.isPending} />
            <Botao titulo="Cancelar compra" variante="fantasma" cheio onPress={() => (setCancelando(true), setErro(null))} />
          </View>
        ) : null}
      </View>

      <Confirmar
        aberta={recebendo}
        aoFechar={() => setRecebendo(false)}
        titulo="Recebeu a mercadoria?"
        texto={estoqueLigado ? 'Os itens entram no estoque agora.' : 'Registra que a mercadoria chegou.'}
        rotuloConfirmar="Confirmar recebimento"
        perigo={false}
        onConfirmar={() => void confirmarRecebimento()}
        carregando={receber.isPending}>
        {estoqueLigado ? <Interruptor rotulo="Atualizar o custo dos produtos" dica="Usa o custo médio entre o que já tinha e o que chegou." valor={atualizarCusto} onChange={setAtualizarCusto} /> : null}
        {erro && recebendo ? <Aviso tom="erro" texto={erro} /> : null}
      </Confirmar>
      <Confirmar
        aberta={cancelando}
        aoFechar={() => (setCancelando(false), setErro(null))}
        titulo="Cancelar esta compra?"
        texto={`A compra fica no histórico como cancelada${p.receivedAt && estoqueLigado ? ' e o estoque que entrou é estornado' : ''}.`}
        rotuloConfirmar="Cancelar compra"
        onConfirmar={() => void confirmarCancelamento()}
        carregando={cancelar.isPending}>
        <Campo rotulo="Motivo" value={motivo} onChangeText={setMotivo} />
        {erro && cancelando ? <Aviso tom="erro" texto={erro} /> : null}
      </Confirmar>
    </Page>
  );
}
