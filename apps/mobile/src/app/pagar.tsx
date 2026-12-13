import { PAYABLE_STATUS_LABEL, formatBRL, formatDate, isoDay, isoFromBR, mascararData, payableDueText, payableStatus, payableTotals, type PayableStatus } from '@evo/core';
import { useAccountsPayable, useAddPayable, useFeature, useMarkAccountPaid, useModules, usePermissions, type Payable } from '@evo/data';
import { useRouter } from 'expo-router';
import { CheckCheck, Plus, WalletCards } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, Botao, Campo, CampoMoeda, Confirmar, Deslizavel, ErroTela, Linha, ListaSkeleton, Selo, Sheet, Texto, Vazio, type TomSelo } from '@/ui/evo';

const TOM: Record<PayableStatus, TomSelo> = { paid: 'sucesso', overdue: 'erro', due_soon: 'aviso', open: 'neutro' };

/** Contas a pagar: plano Completo, só o dono. */
export default function Pagar() {
  const router = useRouter();
  const permitido = useFeature('contas-pagar');
  const { isOwner } = usePermissions();
  // Contas lançadas e compras ainda não pagas, na mesma lista e nos mesmos totais (P2).
  const { data, isLoading, isError, refetch, isRefetching } = useAccountsPayable();
  const pagar = useMarkAccountPaid();
  const { has } = useModules();
  const adicionar = useAddPayable();
  const [aberto, setAberto] = useState(false);
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState(0);
  // Digitado como dd/mm/aaaa (regra do projeto); vira aaaa-mm-dd só ao lançar.
  const [vence, setVence] = useState(() => formatDate(isoDay()));
  const [erro, setErro] = useState('');
  const [alvo, setAlvo] = useState<Payable | null>(null);
  const hoje = isoDay();

  if (!isOwner)
    return (
      <Page titulo="Contas a pagar" voltar>
        <Vazio icone={WalletCards} titulo="Só o dono vê as contas" texto="Peça ao dono da empresa para lançar e acompanhar." />
      </Page>
    );
  if (!permitido)
    return (
      <Page titulo="Contas a pagar" voltar>
        <Vazio icone={WalletCards} titulo="Faz parte do plano Completo" texto="Lance aluguel, fornecedores e boletos e veja o que vence primeiro." acao={<Botao titulo="Ver planos" onPress={() => router.push(rota('/planos'))} />} />
      </Page>
    );

  const t = payableTotals(data, hoje);
  const ordem = [...data].sort((a, b) => Number(!!a.paidAt) - Number(!!b.paidAt) || a.dueOn.localeCompare(b.dueOn));

  const lancar = async () => {
    setErro('');
    if (descricao.trim().length < 2) return setErro('Digite o que é a conta.');
    if (valor <= 0) return setErro('Informe o valor.');
    const dueOn = isoFromBR(vence);
    if (!dueOn) return setErro('Use o vencimento como 25/12/2026.');
    try {
      await adicionar.mutateAsync({ description: descricao, supplier: '', amountCents: valor, dueOn, note: '' });
      setAberto(false);
      setDescricao('');
      setValor(0);
      setVence(formatDate(isoDay()));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para lançar agora.');
    }
  };

  return (
    <>
      <PageLista
        titulo="Contas a pagar"
        voltar
        hero={
          <View className="gap-4">
            <View className="flex-row gap-6">
              <View>
                <Texto v="legenda" cor="lavSuave">
                  A pagar
                </Texto>
                <Texto v="num" cor="lavClara" style={{ fontSize: 28, lineHeight: 32 }}>
                  {formatBRL(t.openCents)}
                </Texto>
              </View>
              <View>
                <Texto v="legenda" cor="lavSuave">
                  Atrasadas
                </Texto>
                <Texto v="num" cor={t.overdueCents ? 'erro' : 'lavClara'} style={{ fontSize: 28, lineHeight: 32 }}>
                  {formatBRL(t.overdueCents)}
                </Texto>
              </View>
            </View>
            {has('purchases') ? (
              <Texto v="legenda" cor="lavSuave">
                Inclui as compras ainda não pagas.
              </Texto>
            ) : null}
            <Botao titulo="Nova conta" icone={Plus} onPress={() => setAberto(true)} />
          </View>
        }
        data={ordem}
        keyExtractor={(p) => p.id}
        onRefresh={() => void refetch()}
        refreshing={isRefetching}
        vazio={
          isLoading ? <ListaSkeleton /> : isError ? <ErroTela texto="Não deu para carregar as contas." onTentar={() => void refetch()} /> : <Vazio icone={WalletCards} titulo="Nada a pagar" texto={has('purchases') ? 'Sem contas lançadas nem compras em aberto. Toque em "Nova conta" para lançar.' : 'Toque em "Nova conta" para lançar a primeira.'} />
        }
        renderItem={({ item: p }) => {
          const s = payableStatus(p, hoje);
          return (
            <Deslizavel aEsquerda={!p.paidAt ? { rotulo: 'Paga', icone: CheckCheck, tom: 'sucesso', onAcao: () => pagar.mutate({ item: p, paid: true }) } : undefined}>
              <Linha
                titulo={p.supplier ? `${p.description} · ${p.supplier}` : p.description}
                detalhe={`${formatBRL(p.amountCents)} · ${p.paidAt ? 'paga' : formatDate(p.dueOn)}${p.paidAt ? '' : ` (${payableDueText(p.dueOn, hoje)})`}`}
                direita={<Selo texto={PAYABLE_STATUS_LABEL[s]} tom={TOM[s]} />}
                apagado={!!p.paidAt}
                onPress={() => setAlvo(p)}
              />
            </Deslizavel>
          );
        }}
      />
      <Sheet aberta={aberto} aoFechar={() => setAberto(false)} titulo="Nova conta">
        <View className="gap-3 pb-2">
          <Campo rotulo="O que é" placeholder="Ex.: Aluguel" value={descricao} onChangeText={setDescricao} />
          <CampoMoeda rotulo="Valor" valor={valor} onChange={setValor} />
          <Campo rotulo="Vencimento" placeholder="25/12/2026" keyboardType="number-pad" value={vence} onChangeText={(t) => setVence(mascararData(t))} />
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          <Botao titulo="Lançar" cheio tamanho="lg" onPress={() => void lancar()} carregando={adicionar.isPending} />
        </View>
      </Sheet>
      <Confirmar
        aberta={!!alvo}
        aoFechar={() => setAlvo(null)}
        titulo={alvo?.paidAt ? 'Desfazer o pagamento?' : 'Marcar como paga?'}
        texto={alvo ? `${alvo.description}${alvo.supplier ? ` · ${alvo.supplier}` : ''} · ${formatBRL(alvo.amountCents)}` : ''}
        rotuloConfirmar={alvo?.paidAt ? 'Desfazer pagamento' : 'Marcar como paga'}
        perigo={false}
        carregando={pagar.isPending}
        onConfirmar={() => {
          const item = alvo ? data.find((x) => x.id === alvo.id) : undefined;
          if (item) pagar.mutate({ item, paid: !item.paidAt });
          setAlvo(null);
        }}
      />
    </>
  );
}
