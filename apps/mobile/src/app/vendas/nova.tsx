import {
  PAYMENT_METHODS,
  addDays,
  changeFor,
  checkSale,
  customerMatches,
  formatBRL,
  formatDate,
  formatQuantity,
  isoDay,
  isoFromBR,
  mascararData,
  mascararTelefone,
  saleProblemMessage,
  saleTotals,
  type PaymentMethod,
} from '@evo/core';
import { sellableProducts, useCompany, useCompanyProfile, useCustomers, useModules, useProducts } from '@evo/data';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight, Minus, Plus, UserRound } from 'lucide-react-native';
import { FlatList, Pressable, View } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';

import { useDescartar } from '@/lib/descartar';
import { cacheOffline, novoIdVenda, useFilaVendas } from '@/lib/fila-vendas';
import { recado } from '@/lib/recado';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, Botao, Busca, Campo, CampoMoeda, Chip, Icone, ListaSkeleton, Sheet, Texto } from '@/ui/evo';

interface ItemCatalogo {
  id: string;
  name: string;
  priceCents: number;
  unit: string;
  trackStock: boolean;
  stock: number;
}
interface ClienteCache {
  id: string;
  name: string;
  /** Para a busca do seletor (F4). Cópias antigas do aparelho podem não ter. */
  phone?: string | null;
  document?: string | null;
}

/**
 * Venda em 3 toques: produto, forma de pagamento, confirmar.
 * Sem internet, a venda entra na fila do aparelho e sobe sozinha depois.
 */
export default function NovaVenda() {
  const router = useRouter();
  const { active } = useCompany();
  const companyId = active?.id ?? '';
  const { has } = useModules();
  const produtos = useProducts({ paraVenda: true });
  const clientes = useCustomers();
  const { data: perfil } = useCompanyProfile();
  const { registrar } = useFilaVendas();

  const [cacheCatalogo, setCacheCatalogo] = useState<ItemCatalogo[] | null>(null);
  const [cacheClientes, setCacheClientes] = useState<ClienteCache[] | null>(null);
  const [extras, setExtras] = useState<ClienteCache[]>([]);
  const [q, setQ] = useState('');
  const [qtd, setQtd] = useState<Record<string, number>>({});
  const [metodo, setMetodo] = useState<PaymentMethod | null>(null);
  const [recebido, setRecebido] = useState(0);
  const [clienteId, setClienteId] = useState<string | null>(null);
  const [escolherCliente, setEscolherCliente] = useState(false);
  // Com o teclado aberto o rodapé encolhe para o essencial (D14): sem as formas de pagamento e o cliente.
  const tecladoAberto = useKeyboardState((k) => k.isVisible);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [saleId, setSaleId] = useState(novoIdVenda);

  // Catálogo do servidor; sem internet, a última cópia guardada no aparelho.
  const catalogoOnline = useMemo(
    () =>
      (produtos.data ? sellableProducts(produtos.data) : null)
        ?.map((p) => ({ id: p.id, name: p.name, priceCents: p.priceCents, unit: p.unit, trackStock: p.trackStock, stock: p.stock })) ?? null,
    [produtos.data],
  );
  const clientesOnline = useMemo(() => clientes.data?.filter((c) => c.active).map((c) => ({ id: c.id, name: c.name, phone: c.phone, document: c.document })) ?? null, [clientes.data]);
  useEffect(() => {
    if (catalogoOnline) void cacheOffline.salvar(companyId, 'catalogo', catalogoOnline);
    else if (produtos.isError) void cacheOffline.ler<ItemCatalogo[]>(companyId, 'catalogo').then(setCacheCatalogo);
  }, [catalogoOnline, produtos.isError, companyId]);
  useEffect(() => {
    if (clientesOnline) void cacheOffline.salvar(companyId, 'clientes', clientesOnline);
    else if (clientes.isError) void cacheOffline.ler<ClienteCache[]>(companyId, 'clientes').then(setCacheClientes);
  }, [clientesOnline, clientes.isError, companyId]);
  const catalogo = useMemo(() => catalogoOnline ?? cacheCatalogo ?? [], [catalogoOnline, cacheCatalogo]);
  const offline = !catalogoOnline && produtos.isError;
  const listaClientes = useMemo(() => {
    const base = clientesOnline ?? cacheClientes ?? [];
    return [...base, ...extras.filter((e) => !base.some((b) => b.id === e.id))];
  }, [clientesOnline, cacheClientes, extras]);

  // Voltando do cadastro rápido: o cliente novo já fica escolhido.
  useFocusEffect(
    useCallback(() => {
      const c = recado.pegarCliente();
      if (c) {
        setExtras((l) => [...l, c]);
        setClienteId(c.id);
        setEscolherCliente(false);
      }
    }, []),
  );

  const porId = useMemo(() => new Map(catalogo.map((p) => [p.id, p])), [catalogo]);
  const linhas = Object.entries(qtd)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => ({ productId: id, quantity: n, unitPriceCents: porId.get(id)?.priceCents ?? 0 }));
  const total = saleTotals(linhas, 0, 0).totalCents;
  const troco = metodo === 'cash' ? changeFor(recebido || null, total) : 0;
  const filtrados = catalogo.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()));
  const bloqueia = perfil?.settings.stockPolicy === 'block';
  const faltando = linhas.filter((l) => {
    const p = porId.get(l.productId);
    return p?.trackStock && l.quantity > p.stock;
  });
  const metodos = PAYMENT_METHODS.filter((m) => m.value !== 'store_credit' || has('customers'));
  const cliente = listaClientes.find((c) => c.id === clienteId);
  // Fiado: o vencimento é perguntado, já com 30 dias (P3). Digitado como dd/mm/aaaa.
  const [venceFiado, setVenceFiado] = useState(() => formatDate(addDays(isoDay(), 30)));

  const mudar = (id: string, delta: number) => {
    setErro(null);
    // "Bloquear a venda sem estoque": recusa já no toque, sem esperar o "Confirmar".
    const p = porId.get(id);
    if (delta > 0 && bloqueia && p?.trackStock && (qtd[id] ?? 0) + delta > p.stock) {
      return setErro(`Sem saldo de ${p.name}. Sua empresa bloqueia venda sem estoque.`);
    }
    setQtd((m) => ({ ...m, [id]: Math.max(0, (m[id] ?? 0) + delta) }));
  };

  // Voltar com produtos na venda pergunta antes de descartar (D10). Sem nada escolhido, volta direto.
  const liberar = useDescartar(linhas.length > 0, 'Descartar esta venda?');

  const confirmar = async () => {
    if (!metodo) return setErro('Escolha a forma de pagamento.');
    const vencimento = metodo === 'store_credit' ? isoFromBR(venceFiado) : null;
    if (metodo === 'store_credit' && (!vencimento || vencimento < isoDay())) return setErro('Use o vencimento do fiado como 25/12/2026, de hoje em diante.');
    const pagamentos = [
      {
        method: metodo,
        amountCents: total,
        receivedCents: metodo === 'cash' && recebido ? recebido : null,
        dueDate: vencimento,
      },
    ];
    const problemas = checkSale({ lines: linhas, discountCents: 0, surchargeCents: 0, payments: pagamentos, customerId: clienteId });
    if (problemas.length) return setErro(saleProblemMessage(problemas[0]!));
    if (bloqueia && faltando.length) return setErro(`Sem saldo de ${porId.get(faltando[0]!.productId)?.name}. Sua empresa bloqueia venda sem estoque.`);
    setSalvando(true);
    setErro(null);
    try {
      const nomes = linhas.map((l) => `${formatQuantity(l.quantity, porId.get(l.productId)?.unit)} ${porId.get(l.productId)?.name ?? ''}`).join(', ');
      const r = await registrar({
        sale: { id: saleId, customerId: clienteId, soldAt: new Date().toISOString(), lines: linhas, payments: pagamentos },
        totalCents: total,
        resumo: `${nomes}${cliente ? ` · ${cliente.name}` : ''}`,
      });
      // Volta para a lista de Vendas que já está na pilha (ou abre uma), sem empilhar outra.
      liberar();
      router.dismissTo({
        pathname: '/vendas',
        params: { feita: r.numero ? String(r.numero) : 'fila', troco: String(troco), avisos: r.avisos.join('|') },
      });
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para registrar a venda.');
      setSaleId(novoIdVenda());
    } finally {
      setSalvando(false);
    }
  };

  return (
    <>
      <PageLista
        titulo="Nova venda"
        voltar
        semIcones
        sticky={<Busca valor={q} onChange={setQ} dica="Buscar produto" />}
        cabecalho={offline ? <Aviso tom="erro" texto="Sem internet. A venda fica guardada no aparelho e sobe sozinha quando a conexão voltar." /> : undefined}
        data={filtrados}
        keyExtractor={(p) => p.id}
        espaco={8}
        vazio={
          produtos.isLoading ? (
            <ListaSkeleton />
          ) : (
            <Texto v="corpo" cor="inkSoft" className="py-10 text-center">
              {catalogo.length ? 'Nada com esse nome.' : 'Cadastre produtos para vender.'}
            </Texto>
          )
        }
        renderItem={({ item }) => {
          const n = qtd[item.id] ?? 0;
          const falta = item.trackStock && n > item.stock;
          return (
            <View className={`flex-row items-center gap-2 rounded-card border bg-white p-2 pl-4 ${n ? 'border-indigo' : 'border-line-light'}`}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Adicionar ${item.name}`} onPress={() => mudar(item.id, 1)} className="min-h-[48px] min-w-0 flex-1 justify-center">
                <Texto v="corpo" peso={500} numberOfLines={1}>
                  {item.name}
                </Texto>
                <Texto v="legenda" cor={falta ? 'erroInk' : 'inkSoft'}>
                  {formatBRL(item.priceCents)}
                  {item.trackStock ? ` · ${item.stock <= 0 ? 'sem estoque' : `${formatQuantity(item.stock, item.unit)} em estoque`}` : ''}
                </Texto>
              </Pressable>
              {n > 0 ? (
                <View className="flex-row items-center gap-1">
                  <Pressable accessibilityRole="button" accessibilityLabel={`Diminuir a quantidade de ${item.name}`} onPress={() => mudar(item.id, -1)} className="h-11 w-11 items-center justify-center rounded-full bg-indigo/10">
                    <Icone icone={Minus} tamanho={20} cor="indigo" />
                  </Pressable>
                  <Texto v="dado" peso={500} style={{ minWidth: 28, textAlign: 'center', fontSize: 17 }}>
                    {n}
                  </Texto>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Aumentar a quantidade de ${item.name}`} onPress={() => mudar(item.id, 1)} className="h-11 w-11 items-center justify-center rounded-full bg-indigo">
                    <Icone icone={Plus} tamanho={20} cor="lavClara" />
                  </Pressable>
                </View>
              ) : null}
            </View>
          );
        }}
        rodape={
          <View className="gap-3 pb-3">
            {!tecladoAberto ? (
              <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Forma de pagamento">
                {metodos.map((m) => (
                  <Chip key={m.value} rotulo={m.label} ativo={metodo === m.value} onPress={() => (setMetodo(m.value), setErro(null))} />
                ))}
              </View>
            ) : null}
            {metodo === 'cash' ? <CampoMoeda rotulo={troco > 0 ? `Recebi em dinheiro · troco ${formatBRL(troco)}` : 'Recebi em dinheiro (para o troco)'} valor={recebido} onChange={setRecebido} /> : null}
            {has('customers') && !tecladoAberto ? (
              <Pressable accessibilityRole="button" onPress={() => setEscolherCliente(true)} className="min-h-touch flex-row items-center gap-2">
                <Icone icone={UserRound} tamanho={18} cor="inkSoft" />
                <Texto v="corpo" cor="inkSoft" style={{ flex: 1, fontSize: 15 }}>
                  {cliente ? cliente.name : metodo === 'store_credit' ? 'Escolha o cliente do fiado' : 'Cliente (opcional)'}
                </Texto>
                <Icone icone={ChevronRight} tamanho={18} cor="lavDeco" />
              </Pressable>
            ) : null}
            {metodo === 'store_credit' ? (
              <Campo rotulo="Vence em" keyboardType="number-pad" placeholder="25/12/2026" value={venceFiado} onChangeText={(t) => (setVenceFiado(mascararData(t)), setErro(null))} />
            ) : null}
            {erro ? <Aviso tom="erro" texto={erro} /> : null}
            {!erro && faltando.length > 0 && !bloqueia ? (
              <Texto v="legenda" cor="avisoInk">
                Sem saldo suficiente de {faltando.map((l) => porId.get(l.productId)?.name).join(', ')}. A venda passa e o estoque fica negativo.
              </Texto>
            ) : null}
            <Botao titulo={linhas.length ? `Confirmar ${formatBRL(total)}` : 'Toque nos produtos'} cheio tamanho="lg" desabilitado={!linhas.length} onPress={() => void confirmar()} carregando={salvando} />
          </View>
        }
      />
      <EscolherCliente
        aberta={escolherCliente}
        aoFechar={() => setEscolherCliente(false)}
        clientes={listaClientes}
        aoEscolher={(id) => (setClienteId(id), setEscolherCliente(false))}
        aoCadastrar={() => {
          setEscolherCliente(false);
          router.push({ pathname: '/clientes/form', params: { rapido: '1' } });
        }}
      />
    </>
  );
}

/** Seletor de cliente da venda com busca por nome, telefone ou documento (F4), como no orçamento e no funil. */
function EscolherCliente({ aberta, aoFechar, clientes, aoEscolher, aoCadastrar }: { aberta: boolean; aoFechar: () => void; clientes: ClienteCache[]; aoEscolher: (id: string | null) => void; aoCadastrar: () => void }) {
  const [q, setQ] = useState('');
  const filtrados = q.trim() ? clientes.filter((c) => customerMatches(c, q)) : [{ id: '', name: 'Sem cliente' }, ...clientes];
  const fechar = () => {
    setQ('');
    aoFechar();
  };
  return (
    <Sheet aberta={aberta} aoFechar={fechar} titulo="Cliente da venda" cheia>
      <View className="pb-2">
        <Busca valor={q} onChange={setQ} dica="Buscar por nome, telefone ou documento" />
      </View>
      <FlatList
        data={filtrados}
        keyExtractor={(c) => c.id || 'nenhum'}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setQ('');
              aoEscolher(item.id || null);
            }}
            className="min-h-[56px] justify-center border-b border-line-light px-1 active:bg-white">
            <Texto v="corpo">{item.name}</Texto>
            {item.phone ? (
              <Texto v="legenda" cor="inkSoft">
                {mascararTelefone(item.phone)}
              </Texto>
            ) : null}
          </Pressable>
        )}
        ListEmptyComponent={
          <Texto v="legenda" cor="inkSoft" className="py-4 text-center">
            {`Nenhum cliente com "${q.trim()}". Cadastre abaixo.`}
          </Texto>
        }
        ListFooterComponent={
          <View className="py-4">
            <Botao titulo="Cadastrar cliente novo" variante="secundario" cheio onPress={() => (setQ(''), aoCadastrar())} />
          </View>
        }
      />
    </Sheet>
  );
}
