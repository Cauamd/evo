import { CHARGE_METHOD_LABEL, CHARGE_STATUS_LABEL, chargeStatus, formatBRL, formatDate, isoDay, type ChargeStatus } from '@evo/core';
import { useCharges, useFeature, useGatewayAccount, useWritable, type Charge } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Plus, QrCode } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { AReceberMes } from '@/ui/cobranca/AReceberMes';
import { PainelLembretes } from '@/ui/cobranca/PainelLembretes';
import { TOM_COBRANCA } from '@/ui/cobranca/tom';
import { TravaRecurso } from '@/ui/casca/Liberar';
import { Aviso, Botao, Busca, Chips, ErroTela, Estat, Linha, ListaSkeleton, Selo, Texto, Vazio } from '@/ui/evo';

type Aba = 'lista' | 'receber' | 'lembretes';
type Filtro = 'all' | ChargeStatus;
const FILTROS: ChargeStatus[] = ['pending', 'overdue', 'paid', 'canceled'];

/** Cobranças pelo Asaas (Deluxe): a lista, o calendário do que entra e os lembretes no WhatsApp. */
export default function Cobrancas() {
  const router = useRouter();
  const { aba: inicial } = useLocalSearchParams<{ aba?: string }>();
  const [aba, setAba] = useState<Aba>(inicial === 'receber' || inicial === 'lembretes' ? inicial : 'lista');
  const escreve = useWritable();
  const permitido = useFeature('cobranca');
  const conta = useGatewayAccount();
  const { data = [], isLoading, isError, refetch, isRefetching } = useCharges();
  const [q, setQ] = useState('');
  const [f, setF] = useState<Filtro>('all');
  const hoje = isoDay();
  const lista = useMemo(
    () =>
      data.filter((c) => {
        const t = q.trim().toLowerCase();
        return (f === 'all' || chargeStatus(c, hoje) === f) && (!t || `${c.customerName} ${c.description} ${c.number}`.toLowerCase().includes(t));
      }),
    [data, f, q, hoje],
  );
  const pendentes = data.filter((c) => c.status === 'pending');
  const vencidas = pendentes.filter((c) => chargeStatus(c, hoje) === 'overdue');
  const pagasNoMes = data.filter((c) => c.status === 'paid' && c.paidAt && isoDay(new Date(c.paidAt)).slice(0, 7) === hoje.slice(0, 7));
  const soma = (l: Charge[]) => l.reduce((t, c) => t + c.amountCents, 0);

  if (!permitido)
    return (
      <Page titulo="Cobranças" voltar>
        <Vazio icone={QrCode} titulo="Faz parte do plano Deluxe" texto="Cobre por Pix, boleto ou cartão na sua conta Asaas e o fiado é baixado sozinho quando o cliente paga." />
        <Botao titulo="Ver planos" cheio onPress={() => router.push(rota('/planos'))} />
      </Page>
    );

  const abas = (
    <Chips
      rotulo="Parte das cobranças"
      valor={aba}
      onChange={setAba}
      opcoes={[
        { id: 'lista', rotulo: 'Cobranças' },
        { id: 'receber', rotulo: 'A receber' },
        { id: 'lembretes', rotulo: 'Lembretes' },
      ]}
    />
  );
  const nova = escreve ? <Botao titulo="Nova cobrança" icone={Plus} tamanho="lg" cheio onPress={() => router.push(rota('/cobrancas/nova'))} /> : undefined;

  if (aba !== 'lista')
    return (
      <Page titulo="Cobranças" voltar sticky={abas}>
        {aba === 'receber' ? (
          <AReceberMes cobrancas={data} />
        ) : (
          <TravaRecurso recurso="lembretes-whatsapp">
            <PainelLembretes />
          </TravaRecurso>
        )}
      </Page>
    );

  return (
    <PageLista
      titulo="Cobranças"
      voltar
      sticky={abas}
      cabecalho={
        <View className="gap-3">
          {!conta.isLoading && !conta.data ? (
            <Aviso tom="info" texto="Ligue a sua conta Asaas para cobrar. O dinheiro cai direto na conta do seu negócio."><Botao titulo="Ligar o Asaas" variante="secundario" onPress={() => router.push(rota("/cobrancas/conta"))} /></Aviso>
          ) : null}
          <View className="flex-row gap-3">
            <Estat rotulo="Em aberto" valor={formatBRL(soma(pendentes))} />
            <Estat rotulo="Vencidas" valor={formatBRL(soma(vencidas))} {...(vencidas.length ? { tom: 'erro' as const } : {})} />
          </View>
          <View className="flex-row">
            <Estat rotulo="Recebido no mês" valor={formatBRL(pagasNoMes.reduce((t, c) => t + (c.paidCents ?? c.amountCents), 0))} />
          </View>
          <Busca valor={q} onChange={setQ} dica="Buscar cliente ou nº" />
          <Chips<Filtro>
            valor={f}
            onChange={setF}
            rotulo="Filtrar por situação"
            opcoes={[{ id: 'all', rotulo: 'Todas', contagem: data.length }, ...FILTROS.map((s) => ({ id: s, rotulo: CHARGE_STATUS_LABEL[s], contagem: data.filter((c) => chargeStatus(c, hoje) === s).length }))]}
          />
        </View>
      }
      rodapeFixo={nova}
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
          <Vazio icone={QrCode} titulo={data.length ? 'Nada com esse filtro' : 'Nenhuma cobrança ainda'} texto={data.length ? 'Tente outro filtro.' : 'Toque em Nova cobrança ou abra um fiado em A receber e use “Cobrar”.'} />
        )
      }
      pe={
        <Texto v="legenda" cor="inkSoft">
          O dinheiro vai direto para a sua conta. A Evo não recebe nem repassa valores.
        </Texto>
      }
      renderItem={({ item: c }: { item: Charge }) => {
        const s = chargeStatus(c, hoje);
        return (
          <Linha
            titulo={c.customerName}
            detalhe={`#${c.number} · ${CHARGE_METHOD_LABEL[c.method]} · vence ${formatDate(c.dueOn)}`}
            direita={
              <View className="items-end gap-1">
                <Texto v="dado" style={{ fontSize: 15 }}>
                  {formatBRL(c.amountCents)}
                </Texto>
                <View>
                  <Selo texto={CHARGE_STATUS_LABEL[s]} tom={TOM_COBRANCA[s]} />
                </View>
              </View>
            }
            onPress={() => router.push(rota(`/cobrancas/${c.id}`))}
          />
        );
      }}
    />
  );
}
