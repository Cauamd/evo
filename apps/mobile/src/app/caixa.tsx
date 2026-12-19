import { CASH_KIND_LABEL, cashDifferenceText, cashSign, cashSummary, formatBRL, formatDateTime, withdrawalLimitMessage, type CashEntryKind, type CashMethod, type CashSummary } from '@evo/core';
import { useCashMove, useCashSessions, useCloseCash, useModuleLevel, useModules, useOpenCash, usePermissions, useSaleCosts, useSales, useWritable, type CashSession } from '@evo/data';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowDownCircle, ArrowUpCircle, Landmark, Lock, LockOpen, Receipt } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { concluido } from '@/lib/haptica';
import { TravaNivel } from '@/ui/casca/Liberar';
import { Page } from '@/ui/casca/Page';
import { avisar, Aviso, Botao, Campo, CampoMoeda, Card, ErroTela, ListaSkeleton, Lucro, Nota, Selo, Sheet, Texto, TituloSecao, Vazio, type TomSelo } from '@/ui/evo';
import { colors } from '@/ui/evo/tema';

const TOM: Record<CashEntryKind, TomSelo> = { sale: 'sucesso', refund: 'erro', withdrawal: 'aviso', deposit: 'info', receivable: 'sucesso' };
const FORMA: Record<CashMethod, string> = { cash: 'Dinheiro', pix: 'Pix', card: 'Cartão' };
const TEXTO = {
  withdrawal: { titulo: 'Sangria (tirar dinheiro)', descricao: 'Ex.: levar o excesso para o banco.', exemplo: 'Depósito no banco' },
  deposit: { titulo: 'Suprimento (colocar dinheiro)', descricao: 'Ex.: reforçar o troco no meio do dia.', exemplo: 'Reforço de troco' },
} as const;

function Diferenca({ centavos }: { centavos: number }) {
  return (
    <Texto v="dado" cor={centavos === 0 ? 'sucessoInk' : centavos > 0 ? 'infoInk' : 'erroInk'} style={{ fontSize: 14 }}>
      {cashDifferenceText(centavos)}
    </Texto>
  );
}

/** Vendido e custo das vendas que caíram neste caixa. Cancelada não conta. Só para quem vê custo. */
function useLucroDoCaixa(sessao: CashSession | undefined) {
  const { can } = usePermissions();
  const veCusto = can('see_costs');
  const ids = new Set(sessao?.entries.filter((e) => e.kind === 'sale' && e.saleId).map((e) => e.saleId));
  const { data: vendas = [] } = useSales({ from: sessao?.openedAt ?? null });
  const doCaixa = vendas.filter((s) => s.status === 'confirmed' && ids.has(s.id));
  const custos = useSaleCosts(veCusto ? doCaixa.map((s) => s.id) : []);
  if (!veCusto || !custos.data) return null;
  return { vendidoCents: doCaixa.reduce((t, s) => t + s.totalCents, 0), custoCents: doCaixa.reduce((t, s) => t + (custos.data.get(s.id) ?? 0), 0) };
}

function Resumo({ resumo: r, lucro }: { resumo: CashSummary; lucro: ReturnType<typeof useLucroDoCaixa> }) {
  const formas = (Object.keys(FORMA) as CashMethod[]).filter((m) => r.byMethod[m] !== 0);
  const max = Math.max(1, ...formas.map((m) => Math.abs(r.byMethod[m])));
  const dados: [string, number][] = [
    ['Abertura', r.openingCents],
    ['Vendas recebidas', r.salesCents - r.refundsCents],
    ...(r.receivablesCents ? ([['Fiado recebido', r.receivablesCents]] as [string, number][]) : []),
    ['Suprimentos', r.depositsCents],
    ['Sangrias', -r.withdrawalsCents],
  ];
  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-2">
        {dados.map(([rotulo, v]) => (
          <View key={rotulo} style={{ flexBasis: '47%', flexGrow: 1 }} className="rounded-[12px] bg-white/70 px-3 py-2.5">
            <Texto v="legenda" cor="inkSoft">
              {rotulo}
            </Texto>
            <Texto v="dado" style={{ fontSize: 15 }}>
              {formatBRL(v || 0)}
            </Texto>
          </View>
        ))}
      </View>
      {formas.map((m) => (
        <View key={m} className="flex-row items-center gap-3">
          <Texto v="corpo" numberOfLines={1} style={{ width: 72, fontSize: 14 }}>
            {FORMA[m]}
          </Texto>
          <View className="h-1.5 flex-1 overflow-hidden rounded-full bg-indigo/10">
            <View style={{ width: `${(Math.abs(r.byMethod[m]) / max) * 100}%`, height: '100%', backgroundColor: colors.brand, borderRadius: 99 }} />
          </View>
          <Texto v="dado" style={{ fontSize: 14, minWidth: 92, textAlign: 'right' }}>
            {formatBRL(r.byMethod[m])}
          </Texto>
        </View>
      ))}
      {lucro ? (
        <View className="flex-row items-center justify-between gap-2 rounded-[12px] border border-line-light bg-white px-3 py-2.5">
          <Texto v="legenda" cor="inkSoft" style={{ fontSize: 14 }}>
            Lucro das vendas
          </Texto>
          <Lucro {...lucro} />
        </View>
      ) : null}
    </View>
  );
}

/** Sangria ou suprimento. O banco exige o motivo. */
function FolhaMover({ tipo, aberta, aoFechar, gaveta }: { tipo: 'withdrawal' | 'deposit'; aberta: boolean; aoFechar: () => void; gaveta: number }) {
  const mover = useCashMove();
  const [valor, setValor] = useState(0);
  const [nota, setNota] = useState('');
  const [erro, setErro] = useState('');
  const t = TEXTO[tipo];
  const registrar = () => {
    // Sangria não passa do que tem na gaveta (o banco também recusa).
    const passou = tipo === 'withdrawal' ? withdrawalLimitMessage(gaveta, valor) : null;
    if (passou) return setErro(passou);
    if (nota.trim().length < 3) return setErro('Explique o motivo.');
    mover.mutate(
      { kind: tipo, amountCents: valor, note: nota.trim() },
      {
        onSuccess: () => {
          concluido();
          avisar(tipo === 'withdrawal' ? `Sangria de ${formatBRL(valor)} registrada` : `Suprimento de ${formatBRL(valor)} registrado`);
          aoFechar();
        },
        onError: (e) => setErro(textoErro(e)),
      },
    );
  };
  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} titulo={t.titulo} descricao={t.descricao} rodape={<Botao titulo="Registrar" tamanho="lg" cheio carregando={mover.isPending} desabilitado={valor <= 0} onPress={registrar} />}>
      <View className="gap-4">
        <CampoMoeda rotulo="Valor" valor={valor} onChange={(v) => (setValor(v), setErro(''))} />
        {tipo === 'withdrawal' ? (
          <Texto v="legenda" cor="inkSoft">
            Na gaveta agora: {formatBRL(Math.max(0, gaveta))}
          </Texto>
        ) : null}
        <Campo rotulo="Motivo" maxLength={80} value={nota} onChangeText={(x) => (setNota(x), setErro(''))} placeholder={t.exemplo} />
        {erro ? <Aviso tom="erro" texto={erro} /> : null}
      </View>
    </Sheet>
  );
}

/** Conferência e fechamento. Contar o dinheiro é do nível Avançado; nos outros o Evo registra o esperado. */
function FolhaFechar({ aberta, aoFechar, resumo, lucro }: { aberta: boolean; aoFechar: () => void; resumo: CashSummary; lucro: ReturnType<typeof useLucroDoCaixa> }) {
  const fechar = useCloseCash();
  const avancado = useModuleLevel('cash', 'avancado');
  const [contado, setContado] = useState<number | null>(null);
  const [erro, setErro] = useState('');
  const enviar = () =>
    fechar.mutate(avancado ? contado : null, {
      onSuccess: (r) => {
        concluido();
        avisar('Caixa fechado', { detalhe: r.differenceCents == null ? `Esperado na gaveta: ${formatBRL(r.expectedCents)}.` : `${cashDifferenceText(r.differenceCents)}.` });
        aoFechar();
      },
      onError: (e) => setErro(textoErro(e)),
    });
  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} cheia titulo="Fechar o caixa" descricao="Confira o resumo do dia antes de fechar." rodape={<Botao titulo="Fechar caixa" tamanho="lg" cheio icone={Lock} carregando={fechar.isPending} onPress={enviar} />}>
      <View className="gap-4">
        <Resumo resumo={resumo} lucro={lucro} />
        <TravaNivel modulo="cash" nivel="avancado" titulo="Conferir o dinheiro contado (esperado x contado)">
          <Card className="gap-3">
            <CampoMoeda rotulo="Quanto tem na gaveta agora?" valor={contado ?? 0} onChange={setContado} />
            <Texto v="legenda" cor="inkSoft">
              Esperado em dinheiro: {formatBRL(resumo.expectedCashCents)}
            </Texto>
            {contado !== null ? (
              <View accessibilityLiveRegion="polite">
                <Diferenca centavos={contado - resumo.expectedCashCents} />
              </View>
            ) : null}
          </Card>
        </TravaNivel>
        {erro ? <Aviso tom="erro" texto={erro} /> : null}
      </View>
    </Sheet>
  );
}

/** Caixa do dia: abre com o troco, registra sangria e suprimento, fecha, confere e mostra os anteriores. */
export default function Caixa() {
  const { has } = useModules();
  const { can } = usePermissions();
  const escreve = useWritable();
  const caixas = useCashSessions();
  const abrir = useOpenCash();
  const [troco, setTroco] = useState(0);
  const [mov, setMov] = useState<{ chave: number; aberta: boolean; tipo: 'withdrawal' | 'deposit' }>({ chave: 0, aberta: false, tipo: 'withdrawal' });
  const [fechamento, setFechamento] = useState({ chave: 0, aberta: false });
  const sessao = caixas.data?.find((s) => !s.closedAt);
  const lucro = useLucroDoCaixa(sessao);
  const resumo = sessao ? cashSummary(sessao.openingCents, sessao.entries) : null;
  const anteriores = (caixas.data ?? []).filter((s) => s.closedAt).slice(0, 10);

  if (!has('cash'))
    return (
      <Page titulo="Caixa" voltar>
        <Vazio icone={Landmark} titulo="Caixa desligado" texto="O dono liga o módulo Caixa em Mais, Módulos." />
      </Page>
    );

  const abrirCaixa = () =>
    abrir.mutate(troco, {
      onSuccess: () => {
        concluido();
        avisar('Caixa aberto. Boas vendas!', { detalhe: `Troco inicial: ${formatBRL(troco)}` });
        setTroco(0);
      },
      onError: (e) => avisar('Não deu para abrir', { tom: 'erro', detalhe: textoErro(e) }),
    });
  const mover = (tipo: 'withdrawal' | 'deposit') => setMov((m) => ({ chave: m.chave + 1, aberta: true, tipo }));

  return (
    <Page
      titulo="Caixa"
      voltar
      rodapeFixo={
        !escreve || caixas.isLoading || caixas.isError ? undefined : !sessao ? (
          <Botao titulo="Abrir caixa" tamanho="lg" cheio icone={LockOpen} carregando={abrir.isPending} onPress={abrirCaixa} />
        ) : can('close_cash') ? (
          <Botao titulo="Fechar caixa" tamanho="lg" cheio icone={Lock} onPress={() => setFechamento((f) => ({ chave: f.chave + 1, aberta: true }))} />
        ) : undefined
      }>
      {caixas.isLoading ? (
        <ListaSkeleton />
      ) : caixas.isError ? (
        <ErroTela texto="Não deu para carregar o caixa." onTentar={() => void caixas.refetch()} />
      ) : (
        <View>
          {!sessao || !resumo ? (
            <Card className="gap-4">
              <View>
                <Texto v="h4">O caixa está fechado</Texto>
                <Texto v="corpo" cor="inkSoft" className="mt-1" style={{ fontSize: 15 }}>
                  Abra com o troco que tem na gaveta. Toda venda recebida cai aqui sozinha.
                </Texto>
              </View>
              <View className="gap-1.5">
                <CampoMoeda rotulo="Troco inicial" valor={troco} onChange={setTroco} />
                <Texto v="legenda" cor="inkSoft">
                  Pode ser zero
                </Texto>
              </View>
            </Card>
          ) : (
            <>
              <Texto v="legenda" cor="inkSoft" style={{ fontSize: 14 }}>
                Aberto desde {formatDateTime(sessao.openedAt)}
              </Texto>
              <LinearGradient colors={[colors.base, colors.surface1]} style={{ borderRadius: 20, padding: 20, marginTop: 12 }}>
                <Texto v="legenda" cor="lavSuave" style={{ fontSize: 14 }}>
                  Dinheiro esperado na gaveta
                </Texto>
                <Texto v="dado" cor="lavClara" className="mt-1" style={{ fontSize: 28, lineHeight: 36 }}>
                  {formatBRL(resumo.expectedCashCents)}
                </Texto>
                <Texto v="legenda" cor="lavSuave" className="mt-1">
                  Saldo em todas as formas: {formatBRL(resumo.netTotalCents)}
                </Texto>
              </LinearGradient>
              {escreve ? (
                <View className="mt-3 flex-row gap-2">
                  <View className="flex-1">
                    <Botao titulo="Sangria" icone={ArrowUpCircle} variante="secundario" cheio onPress={() => mover('withdrawal')} />
                  </View>
                  <View className="flex-1">
                    <Botao titulo="Suprimento" icone={ArrowDownCircle} variante="secundario" cheio onPress={() => mover('deposit')} />
                  </View>
                </View>
              ) : null}
              <TituloSecao>Resumo</TituloSecao>
              <Resumo resumo={resumo} lucro={lucro} />
              <TituloSecao>Lançamentos</TituloSecao>
              {sessao.entries.length === 0 ? (
                <Vazio icone={Receipt} titulo="Nada lançado ainda" texto="As vendas recebidas entram aqui sozinhas." />
              ) : (
                <View className="gap-2">
                  {[...sessao.entries].reverse().map((e) => (
                    <View key={e.id} className="flex-row items-center gap-3 rounded-[14px] bg-white px-3 py-2.5">
                      <Selo texto={CASH_KIND_LABEL[e.kind]} tom={TOM[e.kind]} />
                      <View className="min-w-0 flex-1">
                        {e.note ? (
                          <Texto v="corpo" numberOfLines={1} style={{ fontSize: 14 }}>
                            {e.note}
                          </Texto>
                        ) : null}
                        <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
                          {FORMA[e.method]} · {formatDateTime(e.createdAt)}
                        </Texto>
                      </View>
                      <Texto v="dado" cor={cashSign(e.kind) > 0 ? 'sucessoInk' : 'erroInk'} style={{ fontSize: 14 }}>
                        {cashSign(e.kind) > 0 ? '+' : '−'}
                        {formatBRL(e.amountCents)}
                      </Texto>
                    </View>
                  ))}
                </View>
              )}
              <View className="mt-4">
                <Nota texto="Venda cancelada sai como estorno." />
              </View>
              <FolhaMover key={`m${mov.chave}`} tipo={mov.tipo} aberta={mov.aberta} gaveta={resumo.expectedCashCents} aoFechar={() => setMov((m) => ({ ...m, aberta: false }))} />
              <FolhaFechar key={`f${fechamento.chave}`} aberta={fechamento.aberta} resumo={resumo} lucro={lucro} aoFechar={() => setFechamento((f) => ({ ...f, aberta: false }))} />
            </>
          )}
          {anteriores.length ? (
            <>
              <TituloSecao>Caixas anteriores</TituloSecao>
              <View className="gap-2">
                {anteriores.map((c) => {
                  const r = cashSummary(c.openingCents, c.entries);
                  return (
                    <Card key={c.id} className="p-3.5">
                      <View className="flex-row items-center justify-between gap-2">
                        <Texto v="corpo" style={{ fontSize: 14 }}>
                          {formatDateTime(c.openedAt)}
                        </Texto>
                        <Texto v="dado" style={{ fontSize: 14 }}>
                          {formatBRL(r.salesCents - r.refundsCents)}
                        </Texto>
                      </View>
                      <View className="mt-1 flex-row items-center justify-between gap-2">
                        <Texto v="legenda" cor="inkSoft">
                          fechado {formatDateTime(c.closedAt)}
                        </Texto>
                        {c.countedCents !== null && c.expectedCents !== null ? <Diferenca centavos={c.countedCents - c.expectedCents} /> : null}
                      </View>
                    </Card>
                  );
                })}
              </View>
            </>
          ) : null}
        </View>
      )}
    </Page>
  );
}
