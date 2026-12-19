import {
  CANDIDATE_KIND_LABEL,
  EXPENSE_CATEGORIES,
  STATEMENT_STATUS_LABEL,
  confidenceLabel,
  formatBRL,
  formatDate,
  formatDateTime,
  guessMapping,
  isoDay,
  mapCSV,
  monthBounds,
  parseCSV,
  parseOFX,
  statementKind,
  suggestFor,
  type CSVMapping,
  type CSVTable,
  type Candidate,
  type StatementLine,
  type StatementStatus,
} from '@evo/core';
import {
  useCreateEntryFromLine,
  useFeature,
  useImportStatement,
  useMatchLine,
  usePermissions,
  useReconcileCandidates,
  useSetLineStatus,
  useStatementImports,
  useStatementLines,
  type BankLine,
} from '@evo/data';
import { Check, ChevronDown, ChevronUp, Download, FileUp, Plus, ScanLine, Undo2, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { compartilharCsv, reais } from '@/lib/csv';
import { textoErro } from '@/lib/erro';
import { escolherExtrato } from '@/lib/extrato';
import { concluido } from '@/lib/haptica';
import { SemAcesso, TelaBloqueada } from '@/ui/casca/Liberar';
import { Page } from '@/ui/casca/Page';
import { avisar, Botao, BotaoIcone, Campo, Card, Chips, ErroTela, Estat, Icone, LinhaDado, ListaSkeleton, MiniBotao, Nota, Seletor, SeletorMes, Selo, Sheet, Texto, TituloSecao, Vazio, type TomSelo } from '@/ui/evo';

const TOM: Record<StatementStatus, TomSelo> = { pending: 'aviso', matched: 'sucesso', divergent: 'erro', ignored: 'neutro' };
const chaveDe = (c: Pick<Candidate, 'kind' | 'id'>) => `${c.kind}:${c.id}`;
const rotuloPar = (l: BankLine) => (l.matchKind === 'income' ? 'Receita avulsa' : l.matchKind ? CANDIDATE_KIND_LABEL[l.matchKind] : '');
const falhou = (e: unknown) => avisar('Não deu para salvar', { tom: 'erro', detalhe: textoErro(e) });

/** Extrato em CSV: a pessoa confere qual coluna é o quê. */
function FolhaColunas({ tabela, nome, aberta, aoFechar, importando, onImportar }: { tabela: CSVTable; nome: string; aberta: boolean; aoFechar: () => void; importando: boolean; onImportar: (linhas: StatementLine[]) => void }) {
  const [m, setM] = useState<Partial<CSVMapping>>(() => guessMapping(tabela.header));
  const { date, description, amount } = m;
  const pronto = date !== undefined && description !== undefined && amount !== undefined;
  const exemplo = tabela.rows[0] ?? [];
  const colunas: [keyof CSVMapping, string][] = [
    ['date', 'Data'],
    ['description', 'Descrição'],
    ['amount', 'Valor'],
  ];
  return (
    <Sheet
      aberta={aberta}
      aoFechar={aoFechar}
      cheia
      titulo="Quais colunas são o quê?"
      descricao={`${nome} · ${tabela.rows.length} linhas. Já tentei adivinhar; confira.`}
      rodape={<Botao titulo="Importar" tamanho="lg" cheio desabilitado={!pronto} carregando={importando} onPress={() => pronto && onImportar(mapCSV(tabela, { date, description, amount }))} />}>
      <View className="gap-4">
        {colunas.map(([k, rotulo]) => {
          const i = m[k];
          return (
            <Seletor
              key={k}
              rotulo={rotulo}
              valor={i === undefined ? '' : String(i)}
              vazio="Escolha a coluna…"
              onChange={(v) => setM({ ...m, [k]: Number(v) })}
              opcoes={tabela.header.map((h, n) => ({ id: String(n), rotulo: h || `Coluna ${n + 1}` }))}
              {...(i !== undefined ? { dica: `Ex.: ${exemplo[i] ?? ''}` } : {})}
            />
          );
        })}
      </View>
    </Sheet>
  );
}

/** Gasto ou entrada do banco que não existia no sistema. */
function FolhaCriar({ linha, aberta, aoFechar }: { linha: BankLine; aberta: boolean; aoFechar: () => void }) {
  const criar = useCreateEntryFromLine();
  const saida = linha.amountCents < 0;
  const [categoria, setCategoria] = useState<string>(saida ? 'Outros' : 'Receita avulsa');
  return (
    <Sheet
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Criar lançamento"
      descricao={saida ? 'Vira uma despesa avulsa já paga, que entra no DRE e no fluxo de caixa.' : 'Vira uma receita avulsa, que entra no fluxo de caixa.'}
      rodape={
        <Botao
          titulo="Criar e conciliar"
          tamanho="lg"
          cheio
          carregando={criar.isPending}
          desabilitado={!categoria.trim()}
          onPress={() =>
            criar.mutate(
              { lineId: linha.id, category: categoria.trim() },
              {
                onSuccess: () => {
                  concluido();
                  avisar('Lançamento criado e conciliado');
                  aoFechar();
                },
                onError: falhou,
              },
            )
          }
        />
      }>
      <View className="gap-4">
        <Card>
          <LinhaDado rotulo={linha.description} valor={formatBRL(linha.amountCents)} cor={saida ? 'erroInk' : 'sucessoInk'} />
          <Texto v="legenda" cor="inkSoft">
            {formatDate(linha.date)}
          </Texto>
        </Card>
        {saida ? (
          <Seletor rotulo="Categoria" valor={categoria} onChange={setCategoria} opcoes={EXPENSE_CATEGORIES.map((c) => ({ id: c, rotulo: c }))} />
        ) : (
          <Campo rotulo="Descrição" maxLength={120} value={categoria} onChangeText={setCategoria} />
        )}
      </View>
    </Sheet>
  );
}

/** Um cartão por lançamento do extrato: toque para ver as sugestões e aceitar ou recusar cada uma. */
function CartaoLinha({ linha, candidatos, usados, aberto, aoAlternar, aoRecusar, aoCriar }: { linha: BankLine; candidatos: Candidate[]; usados: Set<string>; aberto: boolean; aoAlternar: () => void; aoRecusar: (chave: string) => void; aoCriar: () => void }) {
  const ligar = useMatchLine();
  const situacao = useSetLineStatus();
  const mudar = (status: 'pending' | 'divergent' | 'ignored', note?: string) => situacao.mutate({ lineId: linha.id, status, ...(note ? { note } : {}) }, { onError: falhou });
  const resolver = linha.status === 'pending' || linha.status === 'divergent';
  const sugestoes = resolver ? suggestFor(linha, candidatos, usados) : [];
  const melhor = !aberto && linha.status === 'pending' ? sugestoes[0] : undefined;
  return (
    <Card className="overflow-hidden p-0">
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: aberto }} accessibilityLabel={`${linha.description}, ${formatBRL(linha.amountCents)}, ${STATEMENT_STATUS_LABEL[linha.status]}`} onPress={aoAlternar} className="flex-row items-center gap-3 p-3.5">
        <View className="min-w-0 flex-1">
          <Texto v="corpo" numberOfLines={1} style={{ fontSize: 15 }}>
            {linha.description}
          </Texto>
          <Texto v="legenda" cor="inkSoft">
            {formatDate(linha.date)}
            {melhor ? ` · sugestão ${confidenceLabel(melhor.confidence).toLowerCase()}` : ''}
          </Texto>
        </View>
        <View className="items-end gap-1">
          <Texto v="dado" cor={linha.amountCents < 0 ? 'erroInk' : 'sucessoInk'} style={{ fontSize: 15 }}>
            {formatBRL(linha.amountCents)}
          </Texto>
          <Selo texto={STATEMENT_STATUS_LABEL[linha.status]} tom={TOM[linha.status]} />
        </View>
        <Icone icone={aberto ? ChevronUp : ChevronDown} tamanho={20} cor="inkSoft" />
      </Pressable>
      {aberto ? (
        <View className="gap-3 border-t border-line-light p-3.5">
          {linha.status === 'matched' ? (
            <>
              <Texto v="corpo" style={{ fontSize: 14 }}>
                Ligado a {candidatos.find((c) => c.kind === linha.matchKind && c.id === linha.matchId)?.label ?? rotuloPar(linha)} ({rotuloPar(linha)})
              </Texto>
              {linha.note ? (
                <Texto v="legenda" cor="inkSoft">
                  {linha.note}
                </Texto>
              ) : null}
              <View className="flex-row">
                <MiniBotao titulo="Desfazer" icone={Undo2} carregando={situacao.isPending} onPress={() => mudar('pending')} />
              </View>
            </>
          ) : linha.status === 'ignored' ? (
            <View className="flex-row">
              <MiniBotao titulo="Voltar para pendente" icone={Undo2} carregando={situacao.isPending} onPress={() => mudar('pending')} />
            </View>
          ) : (
            <>
              <Texto v="corpo" peso={500} style={{ fontSize: 14 }}>
                {sugestoes.length ? 'Sugestões' : 'Nenhum par encontrado'}
              </Texto>
              {!sugestoes.length ? (
                <Texto v="legenda" cor="inkSoft">
                  Nada no sistema com esse valor. Se for um gasto que não estava cadastrado, crie o lançamento.
                </Texto>
              ) : null}
              {sugestoes.map((s) => (
                <View key={chaveDe(s.candidate)} className="rounded-[12px] border border-line-light bg-white p-3">
                  <View className="flex-row flex-wrap items-center gap-2">
                    <Selo texto={CANDIDATE_KIND_LABEL[s.candidate.kind]} />
                    <Selo texto={`${confidenceLabel(s.confidence)} · ${Math.round(s.confidence * 100)}%`} tom={s.confidence >= 0.85 ? 'sucesso' : s.confidence >= 0.7 ? 'info' : 'aviso'} />
                  </View>
                  <Texto v="corpo" className="mt-1" style={{ fontSize: 14 }}>
                    {s.candidate.label}
                  </Texto>
                  <Texto v="legenda" cor="inkSoft">
                    {formatDate(s.candidate.date)} · {formatBRL(s.candidate.amountCents)} · {s.reasons.join(' · ')}
                  </Texto>
                  <View className="mt-2 flex-row gap-2">
                    <MiniBotao
                      titulo="Aceitar"
                      tom="cheio"
                      icone={Check}
                      carregando={ligar.isPending && ligar.variables?.matchId === s.candidate.id}
                      onPress={() =>
                        ligar.mutate(
                          { lineId: linha.id, kind: s.candidate.kind, matchId: s.candidate.id },
                          {
                            onSuccess: () => {
                              concluido();
                              avisar('Conciliado');
                            },
                            onError: falhou,
                          },
                        )
                      }
                    />
                    <MiniBotao titulo="Não é este" icone={X} onPress={() => aoRecusar(chaveDe(s.candidate))} />
                  </View>
                </View>
              ))}
              <View className="flex-row flex-wrap gap-2 border-t border-line-light pt-3">
                <MiniBotao titulo="Criar lançamento" icone={Plus} onPress={aoCriar} />
                {linha.status === 'divergent' ? <MiniBotao titulo="Voltar para pendente" onPress={() => mudar('pending')} /> : <MiniBotao titulo="Divergente" onPress={() => mudar('divergent', 'Marcado pela pessoa')} />}
                <MiniBotao titulo="Ignorar" onPress={() => mudar('ignored')} />
              </View>
            </>
          )}
        </View>
      ) : null}
    </Card>
  );
}

function Conteudo() {
  const hoje = isoDay();
  const [mes, setMes] = useState(hoje.slice(0, 7));
  const { from, to } = monthBounds(mes);
  const extrato = useStatementLines(from, to);
  const { data: candidatos = [] } = useReconcileCandidates(from, to);
  const { data: arquivos = [] } = useStatementImports();
  const importar = useImportStatement();
  const [filtro, setFiltro] = useState<StatementStatus | 'todos'>('pending');
  const [abertaId, setAbertaId] = useState<string | null>(null);
  const [csv, setCsv] = useState<{ chave: number; aberta: boolean; tabela: CSVTable; nome: string } | null>(null);
  const [criando, setCriando] = useState<{ chave: number; aberta: boolean; linha: BankLine } | null>(null);
  // "Não é este" vale só enquanto a tela está aberta.
  const [recusados, setRecusados] = useState<Record<string, string[]>>({});
  const linhas = extrato.data ?? [];
  const usados = new Set(linhas.filter((l) => l.matchKind && l.matchId).map((l) => `${l.matchKind}:${l.matchId}`));
  const conta = (s: StatementStatus) => linhas.filter((l) => l.status === s).length;
  const soma = (s: StatementStatus) => linhas.filter((l) => l.status === s).reduce((t, l) => t + l.amountCents, 0);
  const vistas = linhas.filter((l) => filtro === 'todos' || l.status === filtro);

  const enviar = async (fileName: string, source: 'ofx' | 'csv', lines: StatementLine[]) => {
    const primeira = lines[0];
    if (!primeira) throw new Error('Não achei lançamentos nesse arquivo.');
    const r = await importar.mutateAsync({ fileName, source, lines });
    concluido();
    avisar(`${r.novas} ${r.novas === 1 ? 'lançamento importado' : 'lançamentos importados'}`, r.repetidas ? { detalhe: `${r.repetidas} já estavam aqui e foram ignorados.` } : {});
    // Pula para o mês do lançamento mais novo do arquivo.
    setMes(lines.reduce((a, l) => (l.date > a ? l.date : a), primeira.date).slice(0, 7));
    setFiltro('pending');
  };
  const escolher = async () => {
    try {
      const arq = await escolherExtrato();
      if (!arq) return;
      if (statementKind(arq.nome, arq.texto) === 'ofx') return await enviar(arq.nome, 'ofx', parseOFX(arq.texto));
      const tabela = parseCSV(arq.texto);
      if (!tabela.rows.length) throw new Error('O CSV está vazio.');
      setCsv((c) => ({ chave: (c?.chave ?? 0) + 1, aberta: true, tabela, nome: arq.nome }));
    } catch (e) {
      avisar('Não deu para importar', { tom: 'erro', detalhe: textoErro(e, 'Não deu para ler o arquivo.') });
    }
  };
  const exportar = () =>
    void compartilharCsv('pendencias-conciliacao.csv', [
      ['Data', 'Descrição', 'Valor', 'Situação', 'Observação'],
      ...linhas.filter((l) => l.status === 'pending' || l.status === 'divergent').map((l) => [formatDate(l.date), l.description, reais(l.amountCents), STATEMENT_STATUS_LABEL[l.status], l.note ?? '']),
    ]);

  return (
    <Page
      titulo="Conciliação"
      voltar
      acoes={linhas.length ? <BotaoIcone rotulo="Exportar pendências" icone={Download} cor="lavClara" onPress={exportar} /> : undefined}
      rodapeFixo={<Botao titulo="Importar OFX ou CSV" tamanho="lg" cheio icone={FileUp} carregando={importar.isPending} onPress={() => void escolher()} />}>
      <View className="gap-4">
        {/* O extrato pode ser de mais de um ano atrás: os meses dos arquivos importados continuam ao alcance. */}
        <SeletorMes valor={mes} onChange={setMes} hoje={hoje} quantos={25} />
        {extrato.isLoading ? (
          <ListaSkeleton />
        ) : extrato.isError ? (
          <ErroTela texto="Não deu para carregar o extrato." onTentar={() => void extrato.refetch()} />
        ) : linhas.length === 0 ? (
          <Vazio
            icone={ScanLine}
            titulo={arquivos.length ? 'Nenhum lançamento neste mês' : 'Nenhum extrato importado'}
            texto="Baixe o extrato no app do banco (OFX é o melhor; CSV também serve) e importe aqui. A Evo procura o par de cada lançamento."
          />
        ) : (
          <>
            <View className="flex-row gap-2">
              {(['matched', 'pending', 'divergent'] as const).map((s) => (
                <Estat key={s} rotulo={STATEMENT_STATUS_LABEL[s]} valor={String(conta(s))} dica={formatBRL(soma(s))} />
              ))}
            </View>
            {conta('pending') === 0 && conta('divergent') === 0 ? <Nota texto="Tudo conciliado. O extrato bate com o sistema." /> : null}
            <Chips
              rotulo="Filtrar lançamentos"
              valor={filtro}
              onChange={setFiltro}
              opcoes={[
                { id: 'pending', rotulo: 'Pendentes', contagem: conta('pending') },
                { id: 'divergent', rotulo: 'Divergentes', contagem: conta('divergent') },
                { id: 'matched', rotulo: 'Conciliados', contagem: conta('matched') },
                { id: 'ignored', rotulo: 'Ignorados', contagem: conta('ignored') },
                { id: 'todos', rotulo: 'Todos', contagem: linhas.length },
              ]}
            />
            {vistas.length === 0 ? (
              <Texto v="legenda" cor="inkSoft">
                Nada neste filtro.
              </Texto>
            ) : (
              <View className="gap-2">
                {vistas.map((l) => (
                  <CartaoLinha
                    key={l.id}
                    linha={l}
                    candidatos={candidatos.filter((c) => !(recusados[l.id] ?? []).includes(chaveDe(c)))}
                    usados={usados}
                    aberto={abertaId === l.id}
                    aoAlternar={() => setAbertaId(abertaId === l.id ? null : l.id)}
                    aoRecusar={(k) => setRecusados((r) => ({ ...r, [l.id]: [...(r[l.id] ?? []), k] }))}
                    aoCriar={() => setCriando((c) => ({ chave: (c?.chave ?? 0) + 1, aberta: true, linha: l }))}
                  />
                ))}
              </View>
            )}
          </>
        )}
        {arquivos.length ? (
          <View>
            <TituloSecao>Arquivos importados</TituloSecao>
            <Card>
              {arquivos.map((a) => (
                <View key={a.id} className="min-h-11 justify-center py-1">
                  <Texto v="corpo" numberOfLines={1} style={{ fontSize: 14 }}>
                    {a.fileName}
                  </Texto>
                  <Texto v="legenda" cor="inkSoft">
                    {a.added} novos{a.total > a.added ? ` · ${a.total - a.added} repetidos` : ''} · {formatDateTime(a.createdAt)}
                  </Texto>
                </View>
              ))}
            </Card>
          </View>
        ) : null}
      </View>
      {csv ? (
        <FolhaColunas
          key={`c${csv.chave}`}
          tabela={csv.tabela}
          nome={csv.nome}
          aberta={csv.aberta}
          importando={importar.isPending}
          aoFechar={() => setCsv((c) => (c ? { ...c, aberta: false } : c))}
          onImportar={(l) =>
            void enviar(csv.nome, 'csv', l)
              .then(() => setCsv((c) => (c ? { ...c, aberta: false } : c)))
              .catch((e: unknown) => avisar('Não deu para importar', { tom: 'erro', detalhe: textoErro(e) }))
          }
        />
      ) : null}
      {criando ? <FolhaCriar key={`n${criando.chave}`} linha={criando.linha} aberta={criando.aberta} aoFechar={() => setCriando((c) => (c ? { ...c, aberta: false } : c))} /> : null}
    </Page>
  );
}

/** Conciliação de extrato (OFX ou CSV). Deluxe, só o dono. */
export default function Conciliacao() {
  const { isOwner } = usePermissions();
  const permitido = useFeature('conciliacao');
  if (!isOwner) return <SemAcesso titulo="Conciliação" />;
  if (!permitido) return <TelaBloqueada titulo="Conciliação" recurso="conciliacao" />;
  return <Conteudo />;
}
