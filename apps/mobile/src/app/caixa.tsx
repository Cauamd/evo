import { CASH_KIND_LABEL, cashDifferenceText, cashSign, cashSummary, formatBRL, withdrawalLimitMessage } from '@evo/core';
import { useCashMove, useCashSessions, useCloseCash, useModuleLevel, useModules, useOpenCash } from '@evo/data';
import { ArrowDownToLine, ArrowUpFromLine, Landmark, Lock, Unlock } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, Botao, Campo, CampoMoeda, Confirmar, ErroTela, Linha, ListaSkeleton, Sheet, Texto, Vazio } from '@/ui/evo';

type Acao = 'withdrawal' | 'deposit' | 'close';

const TITULO: Record<Acao, string> = { withdrawal: 'Sangria: tirar dinheiro', deposit: 'Suprimento: pôr dinheiro', close: 'Fechar caixa' };
const ROTULO_VALOR: Record<Acao, string> = { withdrawal: 'Valor da sangria', deposit: 'Valor do suprimento', close: 'Quanto tem na gaveta' };

/** Caixa do dia: abre com o troco, registra sangria e suprimento, fecha e confere. */
export default function Caixa() {
  const { modules } = useModules();
  // A contagem do dinheiro só vale no nível Avançado do Caixa (o banco descarta nos outros planos, como na web).
  const avancado = useModuleLevel('cash', 'avancado');
  const { data = [], isLoading, isError, refetch, isRefetching } = useCashSessions();
  const abrir = useOpenCash();
  const mover = useCashMove();
  const fechar = useCloseCash();
  const [valor, setValor] = useState(0);
  const [nota, setNota] = useState('');
  const [erro, setErro] = useState('');
  // Cada ação tem a sua folha, com o seu campo (antes um só "Valor" servia para tudo).
  const [acao, setAcao] = useState<Acao | null>(null);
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
      setAcao(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para fazer isso agora.');
    }
  };

  const resumo = sessao ? cashSummary(sessao.openingCents, sessao.entries) : null;
  const esperado = resumo?.expectedCashCents ?? 0;

  const abrirAcao = (a: Acao) => {
    setErro('');
    setResultado('');
    setValor(0);
    setNota('');
    setAcao(a);
  };

  const registrar = (kind: 'withdrawal' | 'deposit') => {
    // O banco exige o motivo (3 letras ou mais) na sangria e no suprimento.
    if (valor <= 0) return setErro('Informe um valor maior que zero.');
    if (nota.trim().length < 3) return setErro('Explique o motivo.');
    // Sangria não passa do que tem na gaveta (o banco também recusa).
    const passou = kind === 'withdrawal' && resumo ? withdrawalLimitMessage(resumo.expectedCashCents, valor) : null;
    if (passou) return setErro(passou);
    void tentar(async () => {
      await mover.mutateAsync({ kind, amountCents: valor, note: nota });
      setResultado(kind === 'withdrawal' ? `Sangria de ${formatBRL(valor)} registrada.` : `Suprimento de ${formatBRL(valor)} registrado.`);
    });
  };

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
            {!sessao ? <CampoMoeda rotulo="Troco inicial" valor={valor} onChange={setValor} /> : null}
            {erro && !acao ? <Aviso tom="erro" texto={erro} /> : null}
            {resultado ? <Aviso tom="sucesso" texto={resultado} /> : null}
            {sessao ? (
              <>
                <View className="flex-row gap-3">
                  <View className="flex-1">
                    <Botao titulo="Sangria" icone={ArrowUpFromLine} variante="secundario" cheio onPress={() => abrirAcao('withdrawal')} />
                  </View>
                  <View className="flex-1">
                    <Botao titulo="Suprimento" icone={ArrowDownToLine} variante="secundario" cheio onPress={() => abrirAcao('deposit')} />
                  </View>
                </View>
                <Botao titulo="Fechar caixa" icone={Lock} cheio onPress={() => abrirAcao('close')} />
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
        vazio={isLoading ? <ListaSkeleton /> : isError ? <ErroTela texto="Não deu para carregar o caixa." onTentar={() => void refetch()} /> : <Vazio icone={Landmark} titulo={sessao ? 'Nenhum movimento ainda' : 'Nada aqui por enquanto'} texto="Vendas em dinheiro, sangrias e suprimentos aparecem aqui." />}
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
      <Sheet
        aberta={!!acao && !fechando}
        aoFechar={() => setAcao(null)}
        titulo={acao ? TITULO[acao] : ''}
        descricao={acao === 'close' ? `Pelas contas, devem estar ${formatBRL(esperado)} em dinheiro na gaveta.` : undefined}>
        <View className="gap-3 pb-2">
          {acao === 'close' && !avancado ? (
            <Texto v="corpo" cor="inkSoft">
              A conferência do dinheiro contado faz parte do nível Avançado (plano Deluxe).
            </Texto>
          ) : (
            <CampoMoeda rotulo={acao ? ROTULO_VALOR[acao] : 'Valor'} valor={valor} onChange={setValor} />
          )}
          {acao === 'withdrawal' && resumo ? (
            <Texto v="legenda" cor="inkSoft">
              Na gaveta agora: {formatBRL(Math.max(0, resumo.expectedCashCents))}
            </Texto>
          ) : null}
          {acao === 'withdrawal' || acao === 'deposit' ? (
            <Campo rotulo="Motivo" value={nota} onChangeText={setNota} placeholder={acao === 'withdrawal' ? 'Ex.: levei para o banco' : 'Ex.: troco extra'} />
          ) : null}
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          {acao === 'close' ? (
            <Botao titulo={avancado ? 'Conferir e fechar' : 'Fechar caixa'} icone={Lock} cheio tamanho="lg" onPress={() => setFechando(true)} />
          ) : (
            <Botao titulo={acao === 'withdrawal' ? 'Registrar sangria' : 'Registrar suprimento'} cheio tamanho="lg" carregando={mover.isPending} onPress={() => acao && registrar(acao)} />
          )}
        </View>
      </Sheet>
      <Confirmar
        aberta={fechando}
        aoFechar={() => setFechando(false)}
        titulo="Fechar o caixa?"
        texto={
          avancado && valor > 0
            ? `Contado ${formatBRL(valor)} · esperado ${formatBRL(esperado)}. ${cashDifferenceText(valor - esperado)}.`
            : `Nenhuma contagem informada: o Evo só registra o esperado (${formatBRL(esperado)}).`
        }
        rotuloConfirmar="Fechar caixa"
        perigo={false}
        carregando={fechar.isPending}
        onConfirmar={() => {
          setFechando(false);
          setAcao(null);
          void tentar(async () => {
            const r = await fechar.mutateAsync(avancado && valor > 0 ? valor : null);
            // Uma mensagem só: o resto da tela já diz que o caixa está fechado.
            setResultado(r.differenceCents == null ? `Fechamento registrado. Esperado: ${formatBRL(r.expectedCents)}.` : `Fechamento registrado. ${cashDifferenceText(r.differenceCents)}.`);
          });
        }}
      />
    </>
  );
}
