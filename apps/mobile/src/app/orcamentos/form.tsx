import { QUOTE_DEFAULT_VALIDITY_DAYS, addDays, formatBRL, isoDay, quotePublicUrl, quoteTotals, quoteWhatsAppMessage, whatsappShareLink } from '@evo/core';
import { sellableProducts, useCompany, useCustomers, usePermissions, useProducts, useQuotes, useSaveQuote, useWritable, type Product, type Quote } from '@evo/data';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRight, Plus, Trash2, UserRound } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useDescartar } from '@/lib/descartar';
import { voltar } from '@/lib/voltar';
import { webBase } from '@/lib/web-url';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Busca, Campo, CampoMoeda, Card, Chips, Icone, Sheet, Skeleton, Stepper, Texto } from '@/ui/evo';

interface Linha {
  productId: string;
  nome: string;
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
  /** Preço de tabela do produto: sem a permissão de desconto, a linha usa só ele. */
  precoCadastro: number;
}

/** Lista de produtos na folha: mostra só os primeiros; a busca acha o resto. */
const LIMITE_LISTA = 60;

const DIAS = [
  { id: '3', rotulo: '3 dias' },
  { id: '7', rotulo: '7 dias' },
  { id: '15', rotulo: '15 dias' },
  { id: '30', rotulo: '30 dias' },
];

/** Criar e editar orçamento. Itens, desconto, validade e observação; salva como rascunho ou já envia pelo WhatsApp. */
export default function FormOrcamento() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const produtos = useProducts();
  const orcamentos = useQuotes();
  const existente = id ? orcamentos.data?.find((q) => q.id === id) : undefined;
  if (id && (!existente || !produtos.data))
    return (
      <Page titulo="Orçamento" voltar semIcones>
        <Skeleton className="h-40 rounded-card" />
      </Page>
    );
  return <Editor existente={existente} produtos={produtos.data ?? []} carregandoProdutos={produtos.isLoading} />;
}

function Editor({ existente, produtos, carregandoProdutos }: { existente: Quote | undefined; produtos: Product[]; carregandoProdutos: boolean }) {
  const router = useRouter();
  const { active } = useCompany();
  const escreve = useWritable();
  const { can } = usePermissions();
  const livre = can('discount_prices');
  const clientes = useCustomers();
  const salvar = useSaveQuote();

  const editavel = !existente || existente.status === 'draft' || existente.status === 'sent';
  const preco = useMemo(() => new Map(produtos.map((p) => [p.id, p.priceCents])), [produtos]);

  const [clienteId, setClienteId] = useState<string | null>(existente?.customerId ?? null);
  const [linhas, setLinhas] = useState<Linha[]>(() =>
    (existente?.items ?? []).map((i) => ({ productId: i.productId, nome: i.description, quantity: i.quantity, unitPriceCents: i.unitPriceCents, discountCents: i.discountCents, precoCadastro: preco.get(i.productId) ?? i.unitPriceCents })),
  );
  const [desconto, setDesconto] = useState(existente?.discountCents ?? 0);
  const [dias, setDias] = useState(() => {
    if (!existente) return String(QUOTE_DEFAULT_VALIDITY_DAYS);
    const faltam = Math.round((new Date(`${existente.validUntil}T12:00:00Z`).getTime() - new Date(`${isoDay()}T12:00:00Z`).getTime()) / 86_400_000);
    return DIAS.find((d) => Number(d.id) === faltam)?.id ?? String(QUOTE_DEFAULT_VALIDITY_DAYS);
  });
  const [obs, setObs] = useState(existente?.notes ?? '');
  const [escolherCliente, setEscolherCliente] = useState(false);
  const [escolherProduto, setEscolherProduto] = useState(false);
  const [q, setQ] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  // Voltar com o orçamento mexido pergunta antes de descartar (D10). O Editor só monta com os dados prontos.
  const retrato = JSON.stringify([clienteId, linhas, desconto, dias, obs.trim()]);
  const [inicial] = useState(retrato);
  const liberar = useDescartar(retrato !== inicial, 'Descartar as mudanças do orçamento?');

  const catalogo = useMemo(() => sellableProducts(produtos), [produtos]);
  const filtrados = catalogo.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()));
  const cliente = clientes.data?.find((c) => c.id === clienteId) ?? null;
  const totais = quoteTotals(linhas, desconto);

  const adicionar = (p: (typeof catalogo)[number]) => {
    setErro(null);
    setLinhas((ls) => {
      const i = ls.findIndex((l) => l.productId === p.id);
      if (i >= 0) return ls.map((l, k) => (k === i ? { ...l, quantity: l.quantity + 1 } : l));
      return [...ls, { productId: p.id, nome: p.name, quantity: 1, unitPriceCents: p.priceCents, discountCents: 0, precoCadastro: p.priceCents }];
    });
    setEscolherProduto(false);
    setQ('');
  };
  const mudar = (i: number, parte: Partial<Linha>) => setLinhas((ls) => ls.map((l, k) => (k === i ? { ...l, ...parte } : l)));

  const gravar = async (enviar: boolean) => {
    if (!linhas.length) return setErro('Adicione pelo menos um item ao orçamento.');
    if (linhas.some((l) => !(l.quantity > 0))) return setErro('A quantidade de cada item precisa ser maior que zero.');
    setErro(null);
    try {
      const r = await salvar.mutateAsync({
        ...(existente ? { id: existente.id } : {}),
        customerId: clienteId,
        customerName: cliente?.name ?? null,
        notes: obs.trim() || null,
        validUntil: addDays(isoDay(), Number(dias)),
        discountCents: desconto,
        send: enviar,
        items: linhas.map((l) => ({ productId: l.productId, description: l.nome, quantity: l.quantity, unitPriceCents: l.unitPriceCents, discountCents: l.discountCents })),
      });
      if (enviar) {
        const base = webBase();
        if (base) {
          const msg = quoteWhatsAppMessage({ companyName: active?.name ?? '', customerFirstName: cliente?.name.split(' ')[0] ?? null, number: r.number, totalCents: totais.totalCents, url: quotePublicUrl(base, r.publicCode), validUntil: addDays(isoDay(), Number(dias)) });
          void Linking.openURL(whatsappShareLink(msg, cliente?.phone ?? null));
        }
      }
      liberar();
      voltar(router, '/orcamentos');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para salvar o orçamento.');
    }
  };

  return (
    <>
      <Page
        titulo={existente ? `Orçamento #${existente.number}` : 'Novo orçamento'}
        voltar
        semIcones
        rodape={
          editavel && escreve ? (
            <View className="gap-2 pb-3">
              <View className="flex-row items-baseline justify-between">
                <Texto v="corpo" cor="inkSoft">
                  Total
                </Texto>
                <Texto v="h4">{formatBRL(totais.totalCents)}</Texto>
              </View>
              {erro ? <Aviso tom="erro" texto={erro} /> : null}
              <Botao titulo="Salvar e enviar pelo WhatsApp" cheio tamanho="lg" carregando={salvar.isPending} onPress={() => void gravar(true)} />
              <Botao titulo="Salvar como rascunho" variante="secundario" cheio carregando={salvar.isPending} onPress={() => void gravar(false)} />
            </View>
          ) : undefined
        }>
        <View className="gap-4">
          {!editavel ? <Aviso tom="info" texto="Este orçamento já foi decidido e não pode mais ser alterado." /> : null}
          {!escreve ? <Aviso tom="aviso" texto="Seu teste ou assinatura venceu. Dá para olhar, mas não para salvar." /> : null}

          <Pressable accessibilityRole="button" disabled={!editavel} onPress={() => setEscolherCliente(true)} className="min-h-touch flex-row items-center gap-2">
            <Icone icone={UserRound} tamanho={18} cor="inkSoft" />
            <Texto v="corpo" cor="inkSoft" style={{ flex: 1, fontSize: 15 }}>
              {cliente ? cliente.name : 'Cliente (opcional)'}
            </Texto>
            <Icone icone={ChevronRight} tamanho={18} cor="lavDeco" />
          </Pressable>

          <View className="gap-2">
            <Texto v="tag" cor="inkSoft" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
              Itens
            </Texto>
            {linhas.length === 0 ? (
              <Texto v="legenda" cor="inkSoft">
                Nenhum item ainda. Toque em Adicionar item.
              </Texto>
            ) : (
              linhas.map((l, i) => (
                <Card key={l.productId} className="gap-2">
                  <View className="flex-row items-center justify-between gap-2">
                    <Texto v="corpo" peso={500} numberOfLines={2} style={{ flex: 1 }}>
                      {l.nome}
                    </Texto>
                    {editavel ? (
                      <Pressable accessibilityRole="button" accessibilityLabel={`Remover ${l.nome} do orçamento`} onPress={() => setLinhas((ls) => ls.filter((_, k) => k !== i))} className="h-11 w-11 items-center justify-center">
                        <Icone icone={Trash2} tamanho={20} cor="inkSoft" />
                      </Pressable>
                    ) : null}
                  </View>
                  <View className="flex-row items-center justify-between gap-3">
                    <Stepper valor={l.quantity} onChange={(v) => mudar(i, { quantity: v })} rotulo={`quantidade de ${l.nome}`} min={1} />
                    <Texto v="dado" style={{ fontSize: 16 }}>
                      {formatBRL(Math.round(l.quantity * l.unitPriceCents) - l.discountCents)}
                    </Texto>
                  </View>
                  {livre && editavel ? (
                    <>
                      <CampoMoeda rotulo="Preço unitário" valor={l.unitPriceCents} onChange={(v) => mudar(i, { unitPriceCents: v })} />
                      <CampoMoeda rotulo="Desconto neste item" valor={l.discountCents} onChange={(v) => mudar(i, { discountCents: v })} />
                    </>
                  ) : (
                    <Texto v="legenda" cor="inkSoft">
                      {formatBRL(l.unitPriceCents)} cada{l.discountCents ? ` · desconto de ${formatBRL(l.discountCents)}` : ''}
                    </Texto>
                  )}
                </Card>
              ))
            )}
            {editavel ? <Botao titulo="Adicionar item" icone={Plus} variante="secundario" cheio onPress={() => setEscolherProduto(true)} /> : null}
          </View>

          {livre && editavel ? (
            <CampoMoeda rotulo="Desconto no total" valor={desconto} onChange={setDesconto} />
          ) : desconto ? (
            <Texto v="legenda" cor="inkSoft">
              Desconto no total: {formatBRL(desconto)}
            </Texto>
          ) : null}
          {!livre && editavel ? (
            <Texto v="legenda" cor="inkSoft">
              Preço e desconto seguem o cadastro. Para mudar, peça ao dono a permissão de dar desconto.
            </Texto>
          ) : null}

          {editavel ? <Chips rotulo="Validade do orçamento" valor={dias} onChange={setDias} opcoes={DIAS} /> : null}
          <Campo rotulo="Observações (opcional)" value={obs} onChangeText={setObs} multiline editable={editavel} placeholder="Ex.: entrega em até 5 dias úteis" />
        </View>
      </Page>

      <Sheet aberta={escolherProduto} aoFechar={() => setEscolherProduto(false)} titulo="Adicionar item" cheia>
        <Busca valor={q} onChange={setQ} dica="Buscar produto ou serviço" />
        {filtrados.length === 0 ? (
          <Texto v="corpo" cor="inkSoft" className="py-8 text-center">
            {carregandoProdutos ? 'Carregando…' : 'Nada com esse nome.'}
          </Texto>
        ) : (
          filtrados.slice(0, LIMITE_LISTA).map((item) => (
            <Pressable key={item.id} accessibilityRole="button" onPress={() => adicionar(item)} className="min-h-[56px] justify-center border-b border-line-light px-1 active:bg-white">
              <Texto v="corpo" numberOfLines={1}>
                {item.name}
              </Texto>
              <Texto v="legenda" cor="inkSoft">
                {formatBRL(item.priceCents)}
              </Texto>
            </Pressable>
          ))
        )}
        {filtrados.length > LIMITE_LISTA ? (
          <Texto v="legenda" cor="inkSoft" className="py-3 text-center">
            Mostrando {LIMITE_LISTA} de {filtrados.length}. Digite o nome para achar os outros.
          </Texto>
        ) : null}
      </Sheet>

      <Sheet aberta={escolherCliente} aoFechar={() => setEscolherCliente(false)} titulo="Cliente do orçamento" cheia>
        {[{ id: '', name: 'Sem cliente' }, ...(clientes.data?.filter((c) => c.active) ?? [])].map((item) => (
          <Pressable
            key={item.id || 'nenhum'}
            accessibilityRole="button"
            onPress={() => (setClienteId(item.id || null), setEscolherCliente(false))}
            className="min-h-[56px] justify-center border-b border-line-light px-1 active:bg-white">
            <Texto v="corpo">{item.name}</Texto>
          </Pressable>
        ))}
      </Sheet>
    </>
  );
}
