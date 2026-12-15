import { formatBRL, formatDate, formatDateTime, formatQuantity, paymentLabel, receiveMethodLabel } from '@evo/core';
import { useCancelSale, useCompany, usePermissions, useSale } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { Share, View } from 'react-native';

import { mensagemComprovante } from '@/lib/web-url';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Campo, Card, ErroTela, Selo, Sheet, Skeleton, Texto } from '@/ui/evo';
import { rota } from '@/lib/ir';

export default function DetalheVenda() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: s, isLoading, isError, refetch } = useSale(id ?? null);
  const { can } = usePermissions();
  const cancelar = useCancelSale();
  const { active } = useCompany();
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  if (isLoading)
    return (
      <Page titulo="Venda" voltar>
        <Skeleton className="h-40 rounded-card" />
      </Page>
    );
  if (isError || !s)
    return (
      <Page titulo="Venda" voltar>
        <ErroTela texto="Não deu para abrir a venda." onTentar={() => void refetch()} />
      </Page>
    );

  const confirmar = async () => {
    if (motivo.trim().length < 3) return setErro('Escreva o motivo do cancelamento.');
    try {
      await cancelar.mutateAsync({ id: s.id, reason: motivo.trim() });
      setCancelando(false);
      setErro(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para cancelar.');
    }
  };

  const compartilhar = async () => {
    const texto = mensagemComprovante(active?.name ?? '', s.number, s.receiptToken);
    if (!texto) return setErro('O endereço do sistema web não está configurado neste app (EXPO_PUBLIC_WEB_URL).');
    try {
      await Share.share({ message: texto });
    } catch {
      setErro('Não deu para abrir o compartilhamento.');
    }
  };

  return (
    <Page titulo={`Venda #${s.number}`} voltar>
      <View className="gap-4">
        <View className="flex-row items-center justify-between gap-3">
          <Texto v="legenda" cor="inkSoft">
            {formatDateTime(s.soldAt)}
          </Texto>
          {s.status === 'canceled' ? <Selo texto="Cancelada" tom="erro" /> : <Selo texto="Confirmada" tom="sucesso" />}
        </View>
        <Texto v="h4">{s.customerName ?? 'Sem cliente'}</Texto>
        <Card className="gap-1">
          {s.items.map((it) => (
            <View key={it.id} className="flex-row justify-between gap-3 border-b border-line-light py-2.5">
              <Texto v="corpo" style={{ flex: 1, fontSize: 15 }}>
                {formatQuantity(it.quantity, it.unit)} × {it.description}
              </Texto>
              <Texto v="dado" style={{ fontSize: 15 }}>
                {formatBRL(it.totalCents)}
              </Texto>
            </View>
          ))}
          {s.discountCents > 0 ? (
            <Texto v="legenda" cor="inkSoft" className="pt-2 text-right">
              Desconto −{formatBRL(s.discountCents)}
            </Texto>
          ) : null}
          {s.surchargeCents > 0 ? (
            <Texto v="legenda" cor="inkSoft" className="pt-1 text-right">
              Acréscimo +{formatBRL(s.surchargeCents)}
            </Texto>
          ) : null}
          <Texto v="h4" className="pt-2 text-right">
            Total {formatBRL(s.totalCents)}
          </Texto>
        </Card>
        <Texto v="legenda" cor="inkSoft">
          Pagamento: {s.payments.map((p) => `${paymentLabel(p.method)} ${formatBRL(p.amountCents)}`).join(' + ')}
        </Texto>
        {s.payments
          .filter((p) => p.method === 'store_credit')
          .map((p) => {
            const recebido = p.receipts.reduce((t, r) => t + r.amountCents, 0);
            return (
              <Card key={p.id} className="gap-1.5">
                <Texto v="corpo" peso={500}>
                  Fiado de {formatBRL(p.amountCents)}
                  {p.dueDate ? ` · vence em ${formatDate(p.dueDate)}` : ''}
                </Texto>
                {p.receipts.map((r, n) => (
                  <Texto key={n} v="legenda" cor="inkSoft">
                    {formatDate(r.paidAt)} · recebido {formatBRL(r.amountCents)} ({receiveMethodLabel(r.method)})
                  </Texto>
                ))}
                <View className="flex-row items-center gap-3 pt-1">
                  {p.paidAt ? <Selo texto="Quitado" tom="sucesso" /> : <Selo texto={`Faltam ${formatBRL(p.amountCents - recebido)}`} tom="aviso" />}
                  {!p.paidAt && s.status === 'confirmed' ? <Botao titulo="Receber" variante="fantasma" onPress={() => router.push(rota(`/receber/${p.id}`))} /> : null}
                </View>
              </Card>
            );
          })}
        {s.status === 'canceled' ? (
          <Aviso tom="erro" texto={`Motivo do cancelamento: ${s.cancelReason ?? ''}`} />
        ) : null}
        {erro && !cancelando ? <Aviso tom="erro" texto={erro} /> : null}
        <Botao titulo="Compartilhar comprovante" icone={Share2} variante="secundario" cheio onPress={() => void compartilhar()} />
        {s.status === 'confirmed' && can('cancel_sales') ? <Botao titulo="Cancelar venda" variante="fantasma" cheio onPress={() => setCancelando(true)} /> : null}
      </View>

      <Sheet aberta={cancelando} aoFechar={() => setCancelando(false)} titulo="Cancelar esta venda?" descricao="A venda fica no histórico como cancelada e os itens voltam para o estoque. Não dá para desfazer.">
        <View className="gap-3 pb-2">
          <Campo rotulo="Motivo" value={motivo} onChangeText={(t) => (setMotivo(t), setErro(null))} placeholder="Ex.: cliente desistiu" />
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          <Botao titulo="Cancelar venda" variante="perigo" cheio tamanho="lg" onPress={() => void confirmar()} carregando={cancelar.isPending} />
          <Botao titulo="Voltar" variante="fantasma" cheio onPress={() => setCancelando(false)} />
        </View>
      </Sheet>
    </Page>
  );
}
