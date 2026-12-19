import { checkLimit, formatBRL, formatDateTime, formatQuantity, isoDay, parseQuantity, periodLabel, quantityUnitError } from '@evo/core';
import {
  useCompany,
  useFeature,
  usePermissions,
  usePlan,
  useProducts,
  useSaveUnit,
  useTeam,
  useTransferStock,
  useUnits,
  useUnitsDetail,
  useUnitsOverview,
  useUnitStock,
  useUnitTransfers,
  type CompanyUnit,
  type Product,
} from '@evo/data';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeftRight, Building2, Crown, Package, Pencil, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { concluido } from '@/lib/haptica';
import { rota } from '@/lib/ir';
import { SemAcesso, TelaBloqueada } from '@/ui/casca/Liberar';
import { Page } from '@/ui/casca/Page';
import {
  avisar,
  Botao,
  BotaoIcone,
  Busca,
  Campo,
  Card,
  Chips,
  colors,
  ErroTela,
  Icone,
  LinhaDado,
  ListaSkeleton,
  MiniBotao,
  Nota,
  Seletor,
  SeletorMes,
  Selo,
  Sheet,
  Skeleton,
  Texto,
  TituloSecao,
  Vazio,
} from '@/ui/evo';

type Aba = 'visao' | 'estoque' | 'lojas';

function FolhaUnidade({ aberta, unidade, aoFechar }: { aberta: boolean; unidade: CompanyUnit | null; aoFechar: () => void }) {
  const salvar = useSaveUnit();
  const [v, setV] = useState({ name: unidade?.name ?? '', address: unidade?.address ?? '', managerName: unidade?.managerName ?? '' });
  const [erro, setErro] = useState('');
  const [erroNome, setErroNome] = useState('');
  const gravar = () => {
    setErro('');
    if (v.name.trim().length < 2) return setErroNome('Dê um nome para a unidade.');
    setErroNome('');
    salvar.mutate(
      { ...(unidade ? { id: unidade.id } : {}), values: v },
      {
        onSuccess: () => {
          concluido();
          avisar(unidade ? 'Unidade salva' : `${v.name.trim()} cadastrada`);
          aoFechar();
        },
        onError: (e) => setErro(textoErro(e)),
      },
    );
  };
  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} titulo={unidade ? 'Editar unidade' : 'Nova unidade'} rodape={<Botao titulo="Salvar" tamanho="lg" cheio carregando={salvar.isPending} onPress={gravar} />}>
      <View className="gap-4">
        <Campo rotulo="Nome" value={v.name} onChangeText={(name) => setV({ ...v, name })} maxLength={60} placeholder="Loja Centro" erro={erroNome} />
        <Campo rotulo="Endereço (opcional)" value={v.address} onChangeText={(address) => setV({ ...v, address })} maxLength={200} autoComplete="street-address" />
        <Campo rotulo="Responsável (opcional)" value={v.managerName} onChangeText={(managerName) => setV({ ...v, managerName })} maxLength={80} erro={erro} />
      </View>
    </Sheet>
  );
}

function FolhaTransferir({ aberta, produtoId, produtos, unidades, aoFechar }: { aberta: boolean; produtoId: string; produtos: Product[]; unidades: CompanyUnit[]; aoFechar: () => void }) {
  const transferir = useTransferStock();
  const [pid, setPid] = useState(produtoId);
  const produto = produtos.find((p) => p.id === pid) ?? produtos[0];
  const saldo = useUnitStock(produto?.id);
  const [de, setDe] = useState(unidades[0]?.id ?? '');
  const [para, setPara] = useState(unidades[1]?.id ?? '');
  const [qtd, setQtd] = useState('1');
  const [nota, setNota] = useState('');
  const [erro, setErro] = useState('');
  if (!produto) return null;
  const tem = (u: string) => `Tem ${formatQuantity(saldo.data?.find((s) => s.unitId === u)?.quantity ?? 0, produto.unit)}`;
  const opcoes = unidades.map((u) => ({ id: u.id, rotulo: u.name }));
  const enviar = () => {
    const n = parseQuantity(qtd);
    if (!n || n <= 0) return setErro('Informe uma quantidade maior que zero.');
    const daUnidade = quantityUnitError(n, produto.unit);
    if (daUnidade) return setErro(daUnidade);
    if (de === para) return setErro('Escolha unidades diferentes.');
    setErro('');
    transferir.mutate(
      { productId: produto.id, fromUnit: de, toUnit: para, quantity: n, note: nota },
      {
        onSuccess: () => {
          concluido();
          avisar('Estoque transferido', { detalhe: `${formatQuantity(n, produto.unit)} de ${produto.name}` });
          aoFechar();
        },
        onError: (e) => setErro(textoErro(e)),
      },
    );
  };
  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} titulo="Transferir estoque" descricao="Leva mercadoria de uma unidade para a outra. Fica no histórico." rodape={<Botao titulo="Transferir" tamanho="lg" cheio carregando={transferir.isPending} onPress={enviar} />}>
      <View className="gap-4">
        <Seletor rotulo="Produto" valor={produto.id} onChange={setPid} opcoes={produtos.map((p) => ({ id: p.id, rotulo: p.name }))} />
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Seletor rotulo="Sai de" valor={de} onChange={setDe} opcoes={opcoes} dica={tem(de)} />
          </View>
          <View className="flex-1">
            <Seletor rotulo="Vai para" valor={para} onChange={setPara} opcoes={opcoes} dica={tem(para)} />
          </View>
        </View>
        <Campo rotulo="Quantidade" mono keyboardType="decimal-pad" selectTextOnFocus value={qtd} onChangeText={setQtd} erro={erro} />
        <Campo rotulo="Observação (opcional)" value={nota} onChangeText={setNota} maxLength={200} placeholder="Ex.: reposição da vitrine" />
      </View>
    </Sheet>
  );
}

function Consolidado() {
  const hoje = isoDay();
  const [mes, setMes] = useState(hoje.slice(0, 7));
  const visao = useUnitsOverview(mes);
  const detalhe = useUnitsDetail(mes);
  const linhas = [...(visao.data ?? [])].sort((a, b) => b.totalCents - a.totalCents);
  const total = linhas.reduce((a, l) => a + l.totalCents, 0);
  const lucro = linhas.some((l) => l.profitCents !== null) ? linhas.reduce((a, l) => a + (l.profitCents ?? 0), 0) : null;
  const maximo = Math.max(1, ...linhas.map((l) => l.totalCents));
  return (
    <View className="gap-3">
      <SeletorMes rotulo="Mês" valor={mes} onChange={setMes} hoje={hoje} />
      {visao.isLoading ? (
        <>
          <Skeleton className="h-28 rounded-card" />
          <Skeleton className="h-48 rounded-card" />
        </>
      ) : visao.isError ? (
        <ErroTela texto="Não deu para carregar a visão das unidades." onTentar={() => void visao.refetch()} />
      ) : (
        <>
          <LinearGradient colors={[colors.base, colors.surface1]} style={{ borderRadius: 20, padding: 20 }}>
            <Texto v="legenda" cor="lavSuave" style={{ fontSize: 14 }}>
              Somando as unidades · {periodLabel(mes)}
            </Texto>
            <Texto v="dado" cor="lavClara" className="mt-1" style={{ fontSize: 28, lineHeight: 36 }} numberOfLines={1} adjustsFontSizeToFit>
              {formatBRL(total)}
            </Texto>
            {lucro !== null ? (
              <Texto v="legenda" cor="lavSuave">
                Lucro {formatBRL(lucro)}
              </Texto>
            ) : null}
          </LinearGradient>
          {total === 0 ? (
            <Vazio icone={Building2} titulo="Nenhuma venda neste mês" texto="Quando as unidades venderem, o comparativo aparece aqui." />
          ) : (
            linhas.map((l, i) => {
              const d = detalhe.data?.get(l.unitId);
              return (
                <Card key={l.unitId}>
                  <View className="flex-row flex-wrap items-center gap-2">
                    {i === 0 ? <Icone icone={Crown} tamanho={16} cor="avisoInk" /> : null}
                    <Texto v="corpo" peso={600} style={{ flexShrink: 1 }}>
                      {i + 1}º · {l.name}
                    </Texto>
                    {l.openCash ? <Selo texto="Caixa aberto" tom="sucesso" /> : null}
                  </View>
                  <Texto v="dado" className="mt-1" style={{ fontSize: 22, lineHeight: 30 }}>
                    {formatBRL(l.totalCents)}
                  </Texto>
                  <View className="mb-2 mt-2 h-2 overflow-hidden rounded-full bg-indigo/10">
                    <View className="h-2 rounded-full bg-brand" style={{ width: `${(l.totalCents / maximo) * 100}%` }} />
                  </View>
                  <LinhaDado rotulo="Vendas" valor={String(l.salesCount)} />
                  <LinhaDado rotulo="Ticket médio" valor={formatBRL(l.salesCount ? Math.round(l.totalCents / l.salesCount) : 0)} />
                  {l.profitCents !== null ? <LinhaDado rotulo="Lucro" valor={formatBRL(l.profitCents)} cor={l.profitCents >= 0 ? 'sucessoInk' : 'erroInk'} /> : null}
                  {d ? <LinhaDado rotulo="Recebido hoje" valor={formatBRL(d.receivedTodayCents)} /> : null}
                  {d && d.staffCount !== null ? <LinhaDado rotulo="Equipe ativa" valor={String(d.staffCount)} /> : null}
                  {d?.topItems.length ? (
                    <Texto v="legenda" cor="inkSoft" className="mt-2">
                      Mais vendidos: {d.topItems.join(', ')}
                    </Texto>
                  ) : null}
                </Card>
              );
            })
          )}
        </>
      )}
    </View>
  );
}

function Transferencias({ unidades, produtos }: { unidades: CompanyUnit[]; produtos: Product[] }) {
  const { active } = useCompany();
  const lista = useUnitTransfers();
  const equipe = useTeam(active?.id ?? null);
  const nomeUnidade = (id: string | null) => unidades.find((u) => u.id === id)?.name ?? '?';
  const quem = (id: string | null) => {
    const m = equipe.data?.members.find((x) => x.userId === id);
    return m ? m.name || m.email : null;
  };
  return (
    <View>
      <TituloSecao>Transferências</TituloSecao>
      {lista.isLoading ? (
        <Skeleton className="h-16 rounded-dd" />
      ) : lista.isError ? (
        <ErroTela onTentar={() => void lista.refetch()} />
      ) : !lista.data?.length ? (
        <Texto v="legenda" cor="inkSoft" style={{ fontSize: 14 }}>
          Nenhuma ainda.
        </Texto>
      ) : (
        <View className="gap-2">
          {lista.data.slice(0, 30).map((t) => {
            const p = produtos.find((x) => x.id === t.productId);
            return (
              <View key={t.id} className="rounded-[14px] bg-white px-3 py-2.5">
                <View className="flex-row items-center gap-2">
                  <Selo texto={formatQuantity(t.quantity, p?.unit)} />
                  <Texto v="corpo" numberOfLines={1} style={{ fontSize: 14, flex: 1 }}>
                    {p?.name ?? 'Item fora da lista'}
                  </Texto>
                </View>
                <Texto v="legenda" cor="inkSoft" className="mt-1">
                  {[`${nomeUnidade(t.fromUnit)} para ${nomeUnidade(t.toUnit)}`, quem(t.createdBy), formatDateTime(t.createdAt), t.note].filter(Boolean).join(' · ')}
                </Texto>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

/** Unidades (Deluxe): visão somada, estoque por loja, transferências e cadastro das lojas. */
export default function Unidades() {
  const router = useRouter();
  const liberado = useFeature('filiais');
  const { isOwner } = usePermissions();
  const plano = usePlan();
  const unidades = useUnits();
  const produtos = useProducts();
  const saldo = useUnitStock();
  const alternar = useSaveUnit();
  const [aba, setAba] = useState<Aba>('visao');
  const [busca, setBusca] = useState('');
  const [quantos, setQuantos] = useState(30);
  // `chave` remonta o formulário a cada abertura, sem perder a animação de fechar.
  const [form, setForm] = useState<{ chave: number; aberta: boolean; unidade: CompanyUnit | null }>({ chave: 0, aberta: false, unidade: null });
  const [transf, setTransf] = useState<{ chave: number; aberta: boolean; produtoId: string }>({ chave: 0, aberta: false, produtoId: '' });
  const [limite, setLimite] = useState(false);

  const porUnidade = useMemo(() => new Map((saldo.data ?? []).map((s) => [`${s.productId}:${s.unitId}`, s.quantity])), [saldo.data]);

  if (!isOwner) return <SemAcesso titulo="Unidades" />;
  if (!liberado) return <TelaBloqueada titulo="Unidades" recurso="filiais" />;

  const todas = unidades.data ?? [];
  const ativas = todas.filter((u) => u.active);
  const comSaldo = (produtos.data ?? []).filter((p) => p.active && p.kind === 'product' && p.trackStock);
  const termo = busca.trim().toLowerCase();
  const lista = comSaldo.filter((p) => !termo || `${p.name} ${p.categoryName ?? ''}`.toLowerCase().includes(termo));
  const cabe = checkLimit(plano, 'units', ativas.length);
  const abrirTransf = (produtoId: string) => setTransf((t) => ({ chave: t.chave + 1, aberta: true, produtoId }));
  const abrirForm = (unidade: CompanyUnit | null) => setForm((f) => ({ chave: f.chave + 1, aberta: true, unidade }));

  return (
    <Page
      titulo="Unidades"
      voltar
      sticky={
        <Chips
          rotulo="Seções"
          valor={aba}
          onChange={setAba}
          opcoes={[
            { id: 'visao', rotulo: 'Consolidado' },
            { id: 'estoque', rotulo: 'Estoque por loja' },
            { id: 'lojas', rotulo: 'Lojas', contagem: todas.length },
          ]}
        />
      }
      rodapeFixo={
        aba === 'lojas' && unidades.data ? (
          <Botao titulo="Nova unidade" tamanho="lg" cheio icone={Plus} onPress={() => (cabe.ok ? abrirForm(null) : setLimite(true))} />
        ) : aba === 'estoque' && ativas.length >= 2 && comSaldo.length ? (
          <Botao titulo="Transferir estoque" tamanho="lg" cheio icone={ArrowLeftRight} onPress={() => abrirTransf(lista[0]?.id ?? comSaldo[0]?.id ?? '')} />
        ) : undefined
      }>
      {aba === 'visao' ? <Consolidado /> : null}

      {aba === 'estoque' ? (
        <View>
          <Busca valor={busca} onChange={setBusca} dica="Buscar produto" />
          <Texto v="legenda" cor="inkSoft" className="mb-3 mt-2">
            O total é o mesmo do Estoque, dividido entre as lojas.
          </Texto>
          {produtos.isLoading || saldo.isLoading ? (
            <ListaSkeleton />
          ) : produtos.isError || saldo.isError ? (
            <ErroTela
              onTentar={() => {
                void produtos.refetch();
                void saldo.refetch();
              }}
            />
          ) : lista.length === 0 ? (
            <Vazio icone={Package} titulo={termo ? 'Nada encontrado' : 'Nenhum produto com estoque'} texto={termo ? 'Tente outro nome.' : 'Cadastre produtos com controle de estoque para dividir entre as lojas.'} />
          ) : (
            <View className="gap-2">
              {lista.slice(0, quantos).map((p) => (
                <Card key={p.id} className="p-3.5">
                  <View className="flex-row items-center justify-between gap-2">
                    <Texto v="corpo" peso={500} numberOfLines={1} style={{ fontSize: 15, flex: 1 }}>
                      {p.name}
                    </Texto>
                    <Texto v="dado" style={{ fontSize: 14 }}>
                      {formatQuantity(
                        ativas.reduce((a, u) => a + (porUnidade.get(`${p.id}:${u.id}`) ?? 0), 0),
                        p.unit,
                      )}
                    </Texto>
                  </View>
                  <View className="mt-2 flex-row flex-wrap gap-x-4 gap-y-1">
                    {ativas.map((u) => {
                      const n = porUnidade.get(`${p.id}:${u.id}`) ?? 0;
                      return (
                        <Texto key={u.id} v="legenda" cor={n <= 0 ? 'erroInk' : 'inkSoft'} style={{ fontSize: 14 }}>
                          {u.name}: {formatQuantity(n, p.unit)}
                        </Texto>
                      );
                    })}
                  </View>
                  {ativas.length >= 2 ? (
                    <View className="mt-2 flex-row">
                      <MiniBotao titulo="Transferir" icone={ArrowLeftRight} rotulo={`Transferir ${p.name}`} onPress={() => abrirTransf(p.id)} />
                    </View>
                  ) : null}
                </Card>
              ))}
              {lista.length > quantos ? <Botao titulo="Ver mais" variante="fantasma" cheio onPress={() => setQuantos((n) => n + 30)} /> : null}
            </View>
          )}
          <Transferencias unidades={todas} produtos={produtos.data ?? []} />
        </View>
      ) : null}

      {aba === 'lojas' ? (
        unidades.isLoading ? (
          <ListaSkeleton />
        ) : unidades.isError ? (
          <ErroTela onTentar={() => void unidades.refetch()} />
        ) : (
          <View className="gap-3">
            {todas.map((u) => (
              <Card key={u.id} className={`gap-3 ${u.active ? '' : 'opacity-70'}`}>
                <View className="flex-row items-start gap-3">
                  <View className="h-11 w-11 items-center justify-center rounded-[12px] bg-lav-clara">
                    <Icone icone={Building2} tamanho={20} cor="indigo" />
                  </View>
                  <View className="min-w-0 flex-1 gap-0.5">
                    <Texto v="corpo" peso={600}>
                      {u.name}
                    </Texto>
                    {u.isMain ? <Selo texto="Principal" /> : !u.active ? <Selo texto="Desligada" /> : null}
                    {u.address ? (
                      <Texto v="legenda" cor="inkSoft" style={{ fontSize: 14 }}>
                        {u.address}
                      </Texto>
                    ) : null}
                    {u.managerName ? (
                      <Texto v="legenda" cor="inkSoft">
                        Responsável: {u.managerName}
                      </Texto>
                    ) : null}
                  </View>
                  <BotaoIcone rotulo={`Editar ${u.name}`} icone={Pencil} onPress={() => abrirForm(u)} />
                </View>
                {u.isMain ? null : (
                  <View className="flex-row">
                    <MiniBotao
                      titulo={u.active ? 'Desligar' : 'Religar'}
                      rotulo={`${u.active ? 'Desligar' : 'Religar'} ${u.name}`}
                      tom={u.active ? 'perigo' : 'padrao'}
                      carregando={alternar.isPending && alternar.variables?.id === u.id}
                      onPress={() =>
                        alternar.mutate(
                          { id: u.id, values: { name: u.name, address: u.address ?? '', managerName: u.managerName ?? '', active: !u.active } },
                          {
                            onSuccess: () => avisar(u.active ? `${u.name} desligada` : `${u.name} religada`, { detalhe: u.active ? 'As vendas antigas continuam no histórico.' : 'Ela volta a aparecer nas escolhas.' }),
                            onError: (e) => avisar('Não deu para mudar a unidade', { tom: 'erro', detalhe: textoErro(e) }),
                          },
                        )
                      }
                    />
                  </View>
                )}
              </Card>
            ))}
          </View>
        )
      ) : null}

      <FolhaUnidade key={`u${form.chave}`} aberta={form.aberta} unidade={form.unidade} aoFechar={() => setForm((f) => ({ ...f, aberta: false }))} />
      <FolhaTransferir key={`t${transf.chave}`} aberta={transf.aberta} produtoId={transf.produtoId} produtos={comSaldo} unidades={ativas} aoFechar={() => setTransf((t) => ({ ...t, aberta: false }))} />
      <Sheet aberta={limite} aoFechar={() => setLimite(false)} titulo={`O Deluxe inclui até ${cabe.limit ?? 2} unidades`} descricao="Com duas lojas você tem estoque, caixa, vendas e equipe separados, e um painel que soma tudo.">
        <View className="gap-4">
          <Nota texto="Precisa de uma terceira? Fale com a gente: montamos um plano sob medida." />
          <Botao
            titulo="Falar com o Evo"
            variante="secundario"
            cheio
            onPress={() => {
              setLimite(false);
              router.push(rota('/suporte'));
            }}
          />
        </View>
      </Sheet>
    </Page>
  );
}
