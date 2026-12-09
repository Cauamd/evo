import { Ionicons } from '@expo/vector-icons';
import {
  PAYMENT_METHODS,
  addDays,
  changeFor,
  checkSale,
  formatBRL,
  formatQuantity,
  isoDay,
  saleProblemMessage,
  saleTotals,
  type PaymentMethod,
} from '@evo/core';
import { sellableProducts, useCompany, useCompanyProfile, useCustomers, useModules, useProducts } from '@evo/data';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';

import { cacheOffline, novoIdVenda, useFilaVendas } from '@/lib/fila-vendas';
import { recado } from '@/lib/recado';
import { Aviso, Botao } from '@/ui/primitives';
import { Busca, CampoValor, Chip, Rodape, Tela } from '@/ui/kit';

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
  const produtos = useProducts();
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
  const clientesOnline = useMemo(() => clientes.data?.filter((c) => c.active).map((c) => ({ id: c.id, name: c.name })) ?? null, [clientes.data]);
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

  const mudar = (id: string, delta: number) => {
    setErro(null);
    setQtd((m) => ({ ...m, [id]: Math.max(0, (m[id] ?? 0) + delta) }));
  };

  const confirmar = async () => {
    if (!metodo) return setErro('Escolha a forma de pagamento.');
    const pagamentos = [
      {
        method: metodo,
        amountCents: total,
        receivedCents: metodo === 'cash' && recebido ? recebido : null,
        dueDate: metodo === 'store_credit' ? addDays(isoDay(), 30) : null,
      },
    ];
    const problemas = checkSale({ lines: linhas, discountCents: 0, surchargeCents: 0, payments: pagamentos, customerId: clienteId });
    if (problemas.length) return setErro(saleProblemMessage(problemas[0]!));
    if (bloqueia && faltando.length) return setErro(`Sem saldo de ${porId.get(faltando[0]!.productId)?.name}. Sua empresa bloqueia venda sem estoque.`);
    setSalvando(true);
    setErro(null);
    try {
      const nomes = linhas.map((l) => `${formatQuantity(l.quantity)} ${porId.get(l.productId)?.name ?? ''}`).join(', ');
      const r = await registrar({
        sale: { id: saleId, customerId: clienteId, soldAt: new Date().toISOString(), lines: linhas, payments: pagamentos },
        totalCents: total,
        resumo: `${nomes}${cliente ? ` · ${cliente.name}` : ''}`,
      });
      // Volta para a lista de Vendas que já está na pilha (ou abre uma), sem empilhar outra.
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

  if (escolherCliente) {
    return (
      <Tela titulo="Cliente da venda">
        <FlatList
          data={[{ id: '', name: 'Sem cliente' }, ...listaClientes]}
          keyExtractor={(c) => c.id || 'nenhum'}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => (setClienteId(item.id || null), setEscolherCliente(false))}
              className="min-h-[56px] justify-center border-b border-border-strong/60 px-4 active:bg-surface-1">
              <Text className="text-[16px] text-lav-clara">{item.name}</Text>
            </Pressable>
          )}
          ListFooterComponent={
            <View className="p-4">
              <Botao titulo="Cadastrar cliente novo" variante="secundario" onPress={() => router.push({ pathname: '/clientes/form', params: { rapido: '1' } })} />
            </View>
          }
        />
      </Tela>
    );
  }

  return (
    <Tela titulo="Nova venda">
      {offline ? (
        <View className="mx-4 mb-2">
          <Aviso tom="erro" texto="Sem internet. A venda fica guardada no aparelho e sobe sozinha quando a conexão voltar." />
        </View>
      ) : null}
      <Busca valor={q} onChange={setQ} dica="Buscar produto" />
      <FlatList
        data={filtrados}
        keyExtractor={(p) => p.id}
        contentContainerClassName="px-4 pb-4 gap-2"
        ListEmptyComponent={
          <Text className="px-4 py-10 text-center text-[15px] text-lav-suave">
            {produtos.isLoading ? 'Carregando produtos…' : catalogo.length ? 'Nada com esse nome.' : 'Cadastre produtos para vender.'}
          </Text>
        }
        renderItem={({ item }) => {
          const n = qtd[item.id] ?? 0;
          const falta = item.trackStock && n > item.stock;
          return (
            <View className={`flex-row items-center gap-2 rounded-dd border p-2 pl-4 ${n ? 'border-coral bg-coral/10' : 'border-border-strong bg-surface-1'}`}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Adicionar ${item.name}`} onPress={() => mudar(item.id, 1)} className="min-h-touch flex-1 justify-center">
                <Text className="text-[16px] text-lav-clara" numberOfLines={1}>
                  {item.name}
                </Text>
                <Text className={`text-[13px] ${falta ? 'text-erro' : 'text-lav-suave'}`}>
                  {formatBRL(item.priceCents)}
                  {item.trackStock ? ` · ${item.stock <= 0 ? 'sem estoque' : `${formatQuantity(item.stock, item.unit)} em estoque`}` : ''}
                </Text>
              </Pressable>
              {n > 0 ? (
                <View className="flex-row items-center gap-1">
                  <Pressable accessibilityRole="button" accessibilityLabel={`Tirar um ${item.name}`} onPress={() => mudar(item.id, -1)} className="h-11 w-11 items-center justify-center rounded-full bg-surface-2">
                    <Ionicons name="remove" size={20} color="#eaedfe" />
                  </Pressable>
                  <Text className="min-w-[28px] text-center text-[17px] font-semibold text-lav-clara">{n}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Mais um ${item.name}`} onPress={() => mudar(item.id, 1)} className="h-11 w-11 items-center justify-center rounded-full bg-coral">
                    <Ionicons name="add" size={20} color="#0a0b1e" />
                  </Pressable>
                </View>
              ) : null}
            </View>
          );
        }}
      />
      <Rodape>
        <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Forma de pagamento">
          {metodos.map((m) => (
            <Chip key={m.value} texto={m.label} ativo={metodo === m.value} onPress={() => (setMetodo(m.value), setErro(null))} />
          ))}
        </View>
        {metodo === 'cash' ? <CampoValor rotulo={troco > 0 ? `Recebi em dinheiro · troco ${formatBRL(troco)}` : 'Recebi em dinheiro (para o troco)'} valor={recebido} onChange={setRecebido} /> : null}
        {has('customers') ? (
          <Pressable accessibilityRole="button" onPress={() => setEscolherCliente(true)} className="min-h-touch flex-row items-center gap-2">
            <Ionicons name="person-outline" size={18} color="#c6c9e7" />
            <Text className="flex-1 text-[15px] text-lav-suave">{cliente ? cliente.name : metodo === 'store_credit' ? 'Escolha o cliente do fiado' : 'Cliente (opcional)'}</Text>
            <Ionicons name="chevron-forward" size={18} color="#4a4f7d" />
          </Pressable>
        ) : null}
        {erro ? <Aviso tom="erro" texto={erro} /> : null}
        {!erro && faltando.length > 0 && !bloqueia ? (
          <Text className="text-[13px] text-aviso">Sem saldo suficiente de {faltando.map((l) => porId.get(l.productId)?.name).join(', ')}. A venda passa e o estoque fica negativo.</Text>
        ) : null}
        <Botao titulo={linhas.length ? `Confirmar ${formatBRL(total)}` : 'Toque nos produtos'} onPress={() => void confirmar()} carregando={salvando} />
      </Rodape>
    </Tela>
  );
}
