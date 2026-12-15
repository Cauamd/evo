import { CHARGE_METHOD_LABEL, CHARGE_STATUS_LABEL, chargeStatus, formatBRL, formatDate, isoDay } from '@evo/core';
import { useCharges, useFeature, useGatewayAccount, useRemindersToday, type Charge } from '@evo/data';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { BellRing, QrCode } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { TOM_COBRANCA } from '@/ui/cobranca/tom';
import { Aviso, Avatar, Botao, Busca, Chips, ErroTela, Linha, ListaSkeleton, Selo, Texto, Vazio } from '@/ui/evo';

type Filtro = 'abertas' | 'paid' | 'all';

/** Cobranças pelo Asaas (Deluxe). Novas cobranças saem do fiado, em A receber. */
export default function Cobrancas() {
  const router = useRouter();
  const { aba } = useLocalSearchParams<{ aba?: string }>();
  const permitido = useFeature('cobranca');
  const temLembretes = useFeature('lembretes-whatsapp');
  const lembretes = useRemindersToday(temLembretes);
  const paraMandar = (lembretes.data ?? []).filter((r) => r.status === 'pending').length;
  const conta = useGatewayAccount();
  const { data = [], isLoading, isError, refetch, isRefetching } = useCharges();
  const [q, setQ] = useState('');
  const [f, setF] = useState<Filtro>('abertas');
  const hoje = isoDay();
  const lista = useMemo(
    () =>
      data.filter((c) => {
        const s = chargeStatus(c, hoje);
        const ok = f === 'all' || (f === 'paid' ? s === 'paid' : s === 'pending' || s === 'overdue');
        return ok && (!q || c.customerName.toLowerCase().includes(q.toLowerCase()) || String(c.number) === q.trim());
      }),
    [data, f, q, hoje],
  );
  const aberto = data.filter((c) => c.status === 'pending').reduce((t, c) => t + c.amountCents, 0);

  if (aba === 'lembretes') return <Redirect href={rota('/cobrancas/lembretes')} />;
  if (!permitido)
    return (
      <Page titulo="Cobranças" voltar>
        <Vazio icone={QrCode} titulo="Faz parte do plano Deluxe" texto="Cobre por Pix, boleto ou cartão na sua conta Asaas e o fiado é baixado sozinho quando o cliente paga." />
        <Botao titulo="Ver planos" cheio onPress={() => router.push(rota('/planos'))} />
      </Page>
    );

  return (
    <PageLista
      titulo="Cobranças"
      voltar
      hero={
        <View>
          <Texto v="legenda" cor="lavSuave">
            Em aberto
          </Texto>
          <Texto v="num" cor="lavClara" style={{ fontSize: 28, lineHeight: 32 }}>
            {formatBRL(aberto)}
          </Texto>
        </View>
      }
      sticky={
        <View className="gap-2">
          {!conta.isLoading && !conta.data ? <Aviso tom="info" texto="Ligue a conta Asaas na web, em Configurações → Cobrança, para criar cobranças." /> : null}
          {temLembretes ? (
            <Botao titulo={`Lembretes de hoje${paraMandar ? ` (${paraMandar})` : ''}`} icone={BellRing} variante="secundario" cheio onPress={() => router.push(rota('/cobrancas/lembretes'))} />
          ) : null}
          <Busca valor={q} onChange={setQ} dica="Buscar cliente ou nº" />
          <Chips<Filtro>
            valor={f}
            onChange={setF}
            rotulo="Filtrar cobranças"
            quebrar
            opcoes={[
              { id: 'abertas', rotulo: 'Em aberto' },
              { id: 'paid', rotulo: 'Pagas' },
              { id: 'all', rotulo: 'Todas' },
            ]}
          />
        </View>
      }
      data={lista}
      keyExtractor={(c: Charge) => c.id}
      onRefresh={() => void refetch()}
      refreshing={isRefetching}
      vazio={
        isLoading ? (
          <ListaSkeleton />
        ) : isError ? (
          <ErroTela texto="Não deu para carregar as cobranças." onTentar={() => void refetch()} />
        ) : (
          <Vazio icone={QrCode} titulo={data.length ? 'Nada aqui' : 'Nenhuma cobrança ainda'} texto={data.length ? 'Troque o filtro ou a busca.' : 'Abra um fiado em A receber e toque em "Cobrar pelo Asaas".'} />
        )
      }
      renderItem={({ item: c }: { item: Charge }) => {
        const s = chargeStatus(c, hoje);
        return (
          <Linha
            titulo={c.customerName}
            detalhe={`nº ${c.number} · ${CHARGE_METHOD_LABEL[c.method]} · vence ${formatDate(c.dueOn)} · ${formatBRL(c.amountCents)}`}
            esquerda={<Avatar nome={c.customerName} />}
            direita={<Selo texto={CHARGE_STATUS_LABEL[s]} tom={TOM_COBRANCA[s]} />}
            onPress={() => router.push(rota(`/cobrancas/${c.id}`))}
          />
        );
      }}
    />
  );
}
