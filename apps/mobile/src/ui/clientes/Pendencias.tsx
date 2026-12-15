import { formatBRL, formatDate, QUOTE_STATUS_LABEL } from '@evo/core';
import { useCustomerPendencies } from '@evo/data';
import { View } from 'react-native';

import { Card, Selo, Skeleton, Texto } from '@/ui/evo';

/** HIS-05: orçamentos em aberto/aprovados e fiados em aberto do cliente, na ficha dele. */
export function Pendencias({ clienteId }: { clienteId: string }) {
  const p = useCustomerPendencies(clienteId);
  if (!p.available) return null;
  const vazio = p.quotes.length === 0 && p.receivables.length === 0;
  return (
    <Card className="gap-2">
      <Texto v="corpo" peso={600}>
        Orçamentos e pendências
      </Texto>
      {p.receivableCents > 0 ? (
        <Texto v="legenda" cor="inkSoft">
          Deve {formatBRL(p.receivableCents)} em fiado
        </Texto>
      ) : null}
      {p.loading ? (
        <Skeleton className="h-16 rounded-card" />
      ) : p.error ? (
        <Texto v="legenda" cor="erroInk">
          Não deu para carregar as pendências agora.
        </Texto>
      ) : vazio ? (
        <Texto v="legenda" cor="inkSoft">
          Nada pendente com este cliente.
        </Texto>
      ) : (
        <>
          {p.quotes.map((q) => (
            <View key={q.id} className="flex-row items-center justify-between gap-3">
              <View className="min-w-0 flex-1 gap-0.5">
                <Texto v="corpo" style={{ fontSize: 15 }}>
                  Orçamento {q.number}
                </Texto>
                <Texto v="legenda" cor="inkSoft">
                  válido até {formatDate(q.validUntil)}
                </Texto>
              </View>
              <View className="items-end gap-1">
                <Texto v="dado" style={{ fontSize: 15 }}>
                  {formatBRL(q.totalCents)}
                </Texto>
                <Selo texto={QUOTE_STATUS_LABEL[q.kind === 'approved' ? 'approved' : q.status]} tom={q.kind === 'approved' ? 'sucesso' : 'neutro'} />
              </View>
            </View>
          ))}
          {p.receivables.map((r) => (
            <View key={r.salePaymentId} className="flex-row items-center justify-between gap-3">
              <View className="min-w-0 flex-1 gap-0.5">
                <Texto v="corpo" style={{ fontSize: 15 }}>
                  Fiado da venda {r.saleNumber}
                </Texto>
                <Texto v="legenda" cor="inkSoft">
                  vence em {formatDate(r.dueDate)}
                </Texto>
              </View>
              <Texto v="dado" style={{ fontSize: 15 }}>
                {formatBRL(r.remainingCents)}
              </Texto>
            </View>
          ))}
        </>
      )}
    </Card>
  );
}
