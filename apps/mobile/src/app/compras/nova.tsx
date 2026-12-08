import {
  PURCHASE_PAYMENTS,
  addDays,
  checkPurchase,
  formatBRL,
  formatDate,
  formatQuantity,
  isoDay,
  purchaseTotal,
  weightedAverageCost,
  type PurchaseLineInput,
} from '@evo/core';
import { useCreatePurchase, useModules, usePermissions, useProducts, useSaveSupplier, useSuppliers, type Product } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { novoIdVenda } from '@/lib/fila-vendas';
import { Busca, Chip, CampoValor, Interruptor, Tela, Vazio } from '@/ui/kit';
import { Aviso, Botao, Campo, Carregando, LinkTexto } from '@/ui/primitives';

interface Linha {
  key: number;
  productId: string | null;
  description: string;
  quantidade: string;
  unitCostCents: number;
}

const numero = (t: string) => {
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

/** "25/12/2026" vira "2026-12-25"; vazio ou inválido vira null. */
function lerData(t: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t.trim());
  if (!m) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) || d.getDate() !== Number(m[1]) ? null : iso;
}

export default function NovaCompra() {
  const router = useRouter();
  const params = useLocalSearchParams<{ produto?: string; qtd?: string; fornecedor?: string }>();
  const { can, loading: permLoading } = usePermissions();
  const { has } = useModules();
  const { data: fornecedores = [] } = useSuppliers();
  const { data: produtos = [] } = useProducts();
  const criar = useCreatePurchase();
  const salvarFornecedor = useSaveSupplier();

  const [compraId] = useState(() => novoIdVenda());
  const [fornecedorId, setFornecedorId] = useState(params.fornecedor ?? '');
  const [novoForn, setNovoForn] = useState<{ nome: string; fone: string } | null>(null);
  const [linhas, setLinhas] = useState<Linha[]>(() => {
    const p = params.produto;
    return [{ key: 1, productId: p ?? null, description: '', quantidade: params.qtd ?? '', unitCostCents: 0 }];
  });
  const [escolhendo, setEscolhendo] = useState<number | null>(null);
  const [busca, setBusca] = useState('');
  const [pagamento, setPagamento] = useState('Pix');
  const [parcelas, setParcelas] = useState('1');
  const [venc, setVenc] = useState(() => formatDate(addDays(isoDay(), 30)));
  const [pago, setPago] = useState(false);
  const [recebido, setRecebido] = useState(false);
  const [atualizarCusto, setAtualizarCusto] = useState(true);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);

  const estoqueLigado = has('stock');
  const vendaveis = useMemo(() => produtos.filter((p) => p.active && p.kind !== 'service'), [produtos]);
  const porId = useMemo(() => new Map(produtos.map((p) => [p.id, p])), [produtos]);
  const credito = pagamento === 'Cartão de crédito';

  const entradas: PurchaseLineInput[] = linhas.map((l) => ({
    productId: l.productId,
    description: l.description,
    quantity: numero(l.quantidade),
    unitCostCents: l.unitCostCents,
  }));
  const total = purchaseTotal(entradas);

  // Prévia do custo médio, como na web: só para quem recebe e atualiza o custo.
  const mudancas = useMemo(() => {
    if (!recebido || !atualizarCusto) return [];
    const out: { nome: string; de: number; para: number }[] = [];
    const vistos = new Set<string>();
    for (const l of entradas) {
      const p = l.productId ? porId.get(l.productId) : undefined;
      if (!p || !p.trackStock || l.quantity <= 0 || l.unitCostCents <= 0 || vistos.has(p.id)) continue;
      vistos.add(p.id);
      const daqui = entradas.filter((x) => x.productId === p.id);
      const qtd = daqui.reduce((s, x) => s + x.quantity, 0);
      const custo = Math.round(daqui.reduce((s, x) => s + x.quantity * x.unitCostCents, 0) / qtd);
      const para = weightedAverageCost(p.stock, p.costCents ?? 0, qtd, custo);
      if (para !== (p.costCents ?? 0)) out.push({ nome: p.name, de: p.costCents ?? 0, para });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linhas, recebido, atualizarCusto, porId]);

  if (permLoading) return <Carregando />;
  if (!can('see_costs'))
    return (
      <Tela titulo="Registrar compra">
        <Vazio titulo="Compras mostram custo" texto="Só o dono, ou quem tem a permissão de ver custos, registra compras." />
      </Tela>
    );

  const mudar = (key: number, patch: Partial<Linha>) => setLinhas((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const escolher = (key: number, p: Product) => {
    const atual = linhas.find((l) => l.key === key);
    mudar(key, { productId: p.id, unitCostCents: atual?.unitCostCents || p.costCents || 0 });
    setEscolhendo(null);
    setBusca('');
  };

  const criarFornecedor = async () => {
    if (!novoForn) return;
    try {
      const f = await salvarFornecedor.mutateAsync({ values: { name: novoForn.nome, phone: novoForn.fone, link: '', notes: '' }, links: [] });
      setFornecedorId(f.id);
      setNovoForn(null);
      setErros((e) => ({ ...e, supplier: '' }));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para cadastrar o fornecedor.');
    }
  };

  const enviar = async () => {
    setErro(null);
    const vencimento = venc.trim() ? lerData(venc) : null;
    const problemas: Record<string, string> = {};
    if (venc.trim() && !vencimento) problemas.due = 'Use a data como 25/12/2026';
    const n = Number(parcelas);
    const c = checkPurchase({
      supplierId: fornecedorId,
      lines: entradas,
      purchasedAt: isoDay(),
      dueDate: vencimento ?? '',
      payment: pagamento,
      installments: credito ? n : null,
    });
    for (const [k, v] of Object.entries(c)) if (v) problemas[k] = v;
    setErros(problemas);
    if (Object.keys(problemas).length) return;
    try {
      await criar.mutateAsync({
        id: compraId,
        supplierId: fornecedorId,
        purchasedAt: isoDay(),
        dueDate: vencimento,
        payment: pagamento,
        installments: credito ? n : null,
        paid: pago,
        receive: recebido,
        updateCost: recebido && atualizarCusto,
        lines: entradas.filter((l) => (l.productId || l.description.trim()) && l.quantity > 0 && l.unitCostCents > 0),
      });
      router.replace(`/compras/${compraId}`);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para registrar a compra.');
    }
  };

  const resultados = vendaveis.filter((p) => !busca || p.name.toLowerCase().includes(busca.toLowerCase())).slice(0, 8);

  return (
    <Tela titulo="Registrar compra">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <ScrollView contentContainerClassName="gap-5 px-4 pb-12" keyboardShouldPersistTaps="handled">
          <View className="gap-2">
            <Text className="text-[14px] font-medium text-lav-suave">Fornecedor</Text>
            <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Fornecedor">
              {fornecedores
                .filter((f) => f.active || f.id === fornecedorId)
                .map((f) => (
                  <Chip key={f.id} texto={f.name} ativo={fornecedorId === f.id} onPress={() => setFornecedorId(f.id)} />
                ))}
            </View>
            {erros.supplier ? <Text accessibilityRole="alert" className="text-[13px] text-erro">{erros.supplier}</Text> : null}
            {novoForn ? (
              <View className="gap-3 rounded-dd border border-border-strong p-3">
                <Campo rotulo="Nome do fornecedor" value={novoForn.nome} onChangeText={(t) => setNovoForn({ ...novoForn, nome: t })} autoFocus />
                <Campo rotulo="Telefone (opcional)" keyboardType="phone-pad" value={novoForn.fone} onChangeText={(t) => setNovoForn({ ...novoForn, fone: t })} />
                <Botao titulo="Cadastrar fornecedor" onPress={() => void criarFornecedor()} carregando={salvarFornecedor.isPending} />
                <Botao titulo="Cancelar" variante="secundario" onPress={() => setNovoForn(null)} />
              </View>
            ) : (
              <LinkTexto texto="Novo fornecedor" onPress={() => setNovoForn({ nome: '', fone: '' })} />
            )}
          </View>

          <View className="gap-3">
            <Text accessibilityRole="header" className="text-[13px] font-semibold uppercase tracking-wide text-lav-suave/70">
              Itens
            </Text>
            {linhas.map((l, i) => {
              const p = l.productId ? porId.get(l.productId) : undefined;
              return (
                <View key={l.key} className="gap-3 rounded-dd border border-border-strong p-3">
                  {estoqueLigado ? (
                    <View className="gap-2">
                      <Text className="text-[14px] font-medium text-lav-suave">Somar no estoque de</Text>
                      <Chip
                        texto={p ? `${p.name}${p.trackStock ? ` · tem ${formatQuantity(p.stock, p.unit)}` : ''}` : 'Nenhum (não é produto de venda)'}
                        ativo={!!p}
                        onPress={() => (setEscolhendo(escolhendo === l.key ? null : l.key), setBusca(''))}
                      />
                      {escolhendo === l.key ? (
                        <View className="gap-1">
                          <Busca valor={busca} onChange={setBusca} dica="Buscar produto" />
                          {p ? <LinkTexto texto="Não é produto de venda" onPress={() => (mudar(l.key, { productId: null }), setEscolhendo(null))} /> : null}
                          {resultados.map((r) => (
                            <Chip key={r.id} texto={`${r.name}${r.trackStock ? ` · tem ${formatQuantity(r.stock, r.unit)}` : ''}`} ativo={r.id === l.productId} onPress={() => escolher(l.key, r)} />
                          ))}
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                  {!p ? <Campo rotulo={`Nome do item ${i + 1}`} value={l.description} onChangeText={(t) => mudar(l.key, { description: t })} placeholder="Ex.: Caixa de papelão M" /> : null}
                  <Campo rotulo={`Quantidade do item ${i + 1}`} keyboardType="decimal-pad" value={l.quantidade} onChangeText={(t) => mudar(l.key, { quantidade: t })} />
                  <CampoValor rotulo={`Valor unitário do item ${i + 1}`} valor={l.unitCostCents} onChange={(v) => mudar(l.key, { unitCostCents: v })} />
                  {linhas.length > 1 ? <LinkTexto texto={`Remover item ${i + 1}`} onPress={() => setLinhas((ls) => ls.filter((x) => x.key !== l.key))} /> : null}
                </View>
              );
            })}
            {erros.lines ? <Text accessibilityRole="alert" className="text-[13px] text-erro">{erros.lines}</Text> : null}
            <Botao
              titulo="Adicionar item"
              variante="secundario"
              onPress={() => setLinhas((ls) => [...ls, { key: Math.max(...ls.map((x) => x.key)) + 1, productId: null, description: '', quantidade: '', unitCostCents: 0 }])}
            />
          </View>

          <View className="gap-2">
            <Text className="text-[14px] font-medium text-lav-suave">Forma de pagamento</Text>
            <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Forma de pagamento">
              {PURCHASE_PAYMENTS.map((f) => (
                <Chip key={f} texto={f} ativo={pagamento === f} onPress={() => setPagamento(f)} />
              ))}
            </View>
            {credito ? <Campo rotulo="Parcelas" keyboardType="number-pad" value={parcelas} onChangeText={setParcelas} erro={erros.installments} /> : null}
            <Campo rotulo="Vencimento (opcional)" keyboardType="numbers-and-punctuation" value={venc} onChangeText={setVenc} placeholder="25/12/2026" erro={erros.due} />
          </View>

          <View className="gap-1">
            <Interruptor rotulo="Já paguei" dica="Desligado, a compra fica em “A pagar”." valor={pago} onChange={setPago} />
            <Interruptor rotulo="Já recebi a mercadoria" dica={estoqueLigado ? 'Ligado, o estoque sobe agora.' : 'Registra que a mercadoria chegou.'} valor={recebido} onChange={setRecebido} />
            {recebido && estoqueLigado ? <Interruptor rotulo="Atualizar o custo dos produtos" dica="Usa o custo médio entre o que já tinha e o que chegou." valor={atualizarCusto} onChange={setAtualizarCusto} /> : null}
          </View>

          {mudancas.map((m) => (
            <Text key={m.nome} className="text-[14px] text-lav-suave">
              {m.nome}: custo {formatBRL(m.de)} → {formatBRL(m.para)}
            </Text>
          ))}

          <View className="rounded-dd bg-surface-1 p-4">
            <Text className="text-[13px] text-lav-suave">Total da compra</Text>
            <Text className="text-[30px] font-bold text-lav-clara">{formatBRL(total)}</Text>
          </View>

          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          <Botao titulo="Registrar compra" onPress={() => void enviar()} carregando={criar.isPending} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Tela>
  );
}
