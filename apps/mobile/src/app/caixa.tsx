import { CASH_KIND_LABEL, cashSign, cashSummary, formatBRL } from '@evo/core';
import { useCashMove, useCashSessions, useCloseCash, useModules, useOpenCash } from '@evo/data';
import { ArrowDownToLine, ArrowUpFromLine, Landmark, Lock, Unlock } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, Botao, Campo, CampoMoeda, Confirmar, ErroTela, Linha, ListaSkeleton, Texto, Vazio } from '@/ui/evo';

/** Caixa do dia: abre com o troco, registra sangria e suprimento, fecha e confere. */
export default function Caixa() {
  const { modules } = useModules();
  const { data = [], isLoading, isError, refetch, isRefetching } = useCashSessions();
  const abrir = useOpenCash();
  const mover = useCashMove();
  const fechar = useCloseCash();
  const [valor, setValor] = useState(0);
  const [nota, setNota] = useState('');
  const [erro, setErro] = useState('');
  const [fechando, setFechando] = useState(false);
  const [resultado, setResultado] = useState('');
  const sessao = data.find((s) => !s.closedAt);

  if (!modules.includes('cash'))
    return (
      <Page titulo="Caixa" voltar>
        <Vazio icone={Landmark} titulo="Caixa desligado" texto="O dono liga o módulo Caixa em Mais, Módulos." />
      </Page>
    );

  const tentar = async (fn: () => Promise<unknown>) => {
    setErro('');
    try {
      await fn();
      setValor(0);
      setNota('');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para fazer isso agora.');
    }
  };

  const resumo = sessao ? cashSummary(sessao.openingCents, sessao.entries) : null;

  return (
    <>
      <PageLista
        titulo="Caixa"
        voltar
        hero={
          sessao && resumo ? (
            <View>
              <Texto v="legenda" cor="lavSuave">
                Dinheiro esperado na gaveta
              </Texto>
              <Texto v="num" cor="lavClara" style={{ fontSize: 32, lineHeight: 36 }}>
                {formatBRL(resumo.expectedCashCents)}
              </Texto>
              <Texto v="legenda" cor="lavSuave">
                Vendas {formatBRL(resumo.salesCents)} · Fiado recebido {formatBRL(resumo.receivablesCents)} · Sangrias {formatBRL(resumo.withdrawalsCents)}
              </Texto>
            </View>
          ) : (
            <Texto v="corpo" cor="lavSuave">
              Caixa fechado. Informe o troco inicial para abrir.
            </Texto>
          )
        }
        cabecalho={
          <View className="gap-3 rounded-card bg-white p-4">
            <CampoMoeda rotulo={sessao ? 'Valor' : 'Troco inicial'} valor={valor} onChange={setValor} />
            {sessao ? <Campo rotulo="Motivo (opcional)" value={nota} onChangeText={setNota} /> : null}
            {erro ? <Aviso tom="erro" texto={erro} /> : null}
            {resultado ? <Aviso tom="sucesso" texto={resultado} /> : null}
            {sessao ? (
              <>
                <View className="flex-row gap-3">
                  <View className="flex-1">
                    <Botao titulo="Sangria" icone={ArrowUpFromLine} variante="secundario" cheio carregando={mover.isPending} onPress={() => void tentar(() => mover.mutateAsync({ kind: 'withdrawal', amountCents: valor, note: nota }))} />
                  </View>
                  <View className="flex-1">
                    <Botao titulo="Suprimento" icone={ArrowDownToLine} variante="secundario" cheio carregando={mover.isPending} onPress={() => void tentar(() => mover.mutateAsync({ kind: 'deposit', amountCents: valor, note: nota }))} />
                  </View>
                </View>
                <Botao titulo="Fechar caixa" icone={Lock} cheio onPress={() => setFechando(true)} />
              </>
            ) : (
              <Botao titulo="Abrir caixa" icone={Unlock} cheio carregando={abrir.isPending} onPress={() => void tentar(() => abrir.mutateAsync(valor))} />
            )}
          </View>
        }
        data={sessao ? [...sessao.entries].reverse() : []}
        keyExtractor={(e) => e.id}
        onRefresh={() => void refetch()}
        refreshing={isRefetching}
        vazio={isLoading ? <ListaSkeleton /> : isError ? <ErroTela texto="Não deu para carregar o caixa." onTentar={() => void refetch()} /> : <Vazio icone={Landmark} titulo={sessao ? 'Nenhum movimento ainda' : 'Caixa fechado'} texto={sessao ? 'Vendas em dinheiro, sangrias e suprimentos aparecem aqui.' : 'Abra o caixa para começar o dia.'} />}
        renderItem={({ item: e }) => (
          <Linha
            titulo={CASH_KIND_LABEL[e.kind]}
            detalhe={e.note ?? ''}
            direita={
              <Texto v="num" cor={cashSign(e.kind) > 0 ? 'sucessoInk' : 'erroInk'}>
                {cashSign(e.kind) > 0 ? '+' : '−'}
                {formatBRL(e.amountCents)}
              </Texto>
            }
          />
        )}
      />
      <Confirmar
        aberta={fechando}
        aoFechar={() => setFechando(false)}
        titulo="Fechar o caixa?"
        texto={valor > 0 ? `Contagem informada: ${formatBRL(valor)}.` : 'Nenhuma contagem informada: o Evo só mostra o valor esperado.'}
        rotuloConfirmar="Fechar caixa"
        perigo={false}
        carregando={fechar.isPending}
        onConfirmar={() => {
          setFechando(false);
          void tentar(async () => {
            const r = await fechar.mutateAsync(valor > 0 ? valor : null);
            setResultado(r.differenceCents == null ? `Caixa fechado. Esperado ${formatBRL(r.expectedCents)}.` : `Caixa fechado. Diferença: ${formatBRL(r.differenceCents)}.`);
          });
        }}
      />
    </>
  );
}
