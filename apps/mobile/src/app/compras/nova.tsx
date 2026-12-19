import {
  PURCHASE_PAYMENTS,
  addDays,
  checkPurchase,
  formatBRL,
  formatDate,
  formatQuantity,
  isoDay,
  isoFromBR,
  mascararData,
  purchaseTotal,
  quantityUnitError,
  unitAllowsFraction,
  weightedAverageCost,
  type PurchaseLineInput,
} from '@evo/core';
import { useCreatePurchase, useModules, usePermissions, useProducts, useSaveSupplier, useSuppliers, type Product } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Plus, Receipt } from 'lucide-react-native';
import { View } from 'react-native';

import { useDescartar } from '@/lib/descartar';
import { novoIdVenda } from '@/lib/fila-vendas';
import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Busca, Campo, CampoMoeda, Card, Chip, Interruptor, Skeleton, Texto, Vazio } from '@/ui/evo';

interface LinhaCompra {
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
  const [linhas, setLinhas] = useState<LinhaCompra[]>(() => {
    const p = params.produto;
    return [{ key: 1, productId: p ?? null, description: '', quantidade: params.qtd ?? '', unitCostCents: 0 }];
  });
  const [escolhendo, setEscolhendo] = useState<number | null>(null);
  const [busca, setBusca] = useState('');
  const [pagamento, setPagamento] = useState('Pix');
  const [parcelas, setParcelas] = useState('1');
  const [venc, setVenc] = useState(() => formatDate(addDays(isoDay(), 30)));
  const [comprada, setComprada] = useState(formatDate(isoDay()));
  const [pago, setPago] = useState(false);
  const [recebido, setRecebido] = useState(false);
  const [atualizarCusto, setAtualizarCusto] = useState(true);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);
  // Voltar com a compra mexida pergunta antes de descartar (D10).
  const retrato = JSON.stringify([fornecedorId, novoForn, linhas, pagamento, parcelas, venc, pago, recebido]);
  const [inicial] = useState(retrato);
  const liberar = useDescartar(retrato !== inicial, 'Descartar esta compra?');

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

  if (permLoading)
    return (
      <Page titulo="Registrar compra" voltar semIcones>
        <Skeleton className="h-40 rounded-card" />
      </Page>
    );
  if (!can('see_costs'))
    return (
      <Page titulo="Registrar compra" voltar semIcones>
        <Vazio icone={Receipt} titulo="Compras mostram custo" texto="Só o dono, ou quem tem a permissão de ver custos, registra compras." />
      </Page>
    );

  const mudar = (key: number, patch: Partial<LinhaCompra>) => setLinhas((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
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
    const problemas: Record<string, string> = {};
    const dia = isoFromBR(comprada);
    if (!dia) problemas.date = 'Use a data como 25/12/2026';
    else if (dia > isoDay()) problemas.date = 'A compra não pode ser no futuro.';
    const vencimento = venc.trim() ? isoFromBR(venc) : null;
    if (venc.trim() && !vencimento) problemas.due = 'Use a data como 25/12/2026';
    for (const l of entradas) {
      const prod = l.productId ? porId.get(l.productId) : undefined;
      const erroUnidade = prod ? quantityUnitError(l.quantity, prod.unit) : null;
      if (erroUnidade) {
        setErro(`${prod?.name}: ${erroUnidade}`);
        return;
      }
    }
    const n = Number(parcelas);
    const c = checkPurchase({
      supplierId: fornecedorId,
      lines: entradas,
      purchasedAt: dia ?? isoDay(),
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
        purchasedAt: dia ?? isoDay(),
        dueDate: vencimento,
        payment: pagamento,
        installments: credito ? n : null,
        paid: pago,
        receive: recebido,
        updateCost: recebido && atualizarCusto,
        lines: entradas.filter((l) => (l.productId || l.description.trim()) && l.quantity > 0 && l.unitCostCents > 0),
      });
      liberar();
      router.replace(rota(`/compras/${compraId}`));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para registrar a compra.');
    }
  };

  const resultados = vendaveis.filter((p) => !busca || p.name.toLowerCase().includes(busca.toLowerCase())).slice(0, 8);

  return (
    <Page
      titulo="Registrar compra"
      voltar
      semIcones
      rodape={
        <View className="gap-2 pb-3">
          {/* No rodapé o erro fica sempre à vista, mesmo com a compra longa. */}
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          <View className="flex-row items-baseline justify-between">
            <Texto v="legenda" cor="inkSoft">
              Total da compra
            </Texto>
            <Texto v="num" style={{ fontSize: 24, lineHeight: 28 }}>
              {formatBRL(total)}
            </Texto>
          </View>
          {/* O total no botão: um valor digitado errado (D16) aparece antes de registrar. */}
          <Botao titulo={total > 0 ? `Registrar compra de ${formatBRL(total)}` : 'Registrar compra'} cheio tamanho="lg" onPress={() => void enviar()} carregando={criar.isPending} />
        </View>
      }>
      <View className="gap-5">
        <View className="gap-2">
          <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
            Fornecedor
          </Texto>
          <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Fornecedor">
            {fornecedores
              .filter((f) => f.active || f.id === fornecedorId)
              .map((f) => (
                <Chip key={f.id} rotulo={f.name} ativo={fornecedorId === f.id} onPress={() => setFornecedorId(f.id)} />
              ))}
          </View>
          {erros.supplier ? (
            <Texto accessibilityRole="alert" v="legenda" cor="erroInk">
              {erros.supplier}
            </Texto>
          ) : null}
          {novoForn ? (
            <Card className="gap-3">
              <Campo rotulo="Nome do fornecedor" value={novoForn.nome} onChangeText={(t) => setNovoForn({ ...novoForn, nome: t })} autoFocus />
              <Campo rotulo="Telefone (opcional)" keyboardType="phone-pad" value={novoForn.fone} onChangeText={(t) => setNovoForn({ ...novoForn, fone: t })} />
              <Botao titulo="Cadastrar fornecedor" variante="secundario" onPress={() => void criarFornecedor()} carregando={salvarFornecedor.isPending} />
              <Botao titulo="Cancelar" variante="fantasma" onPress={() => setNovoForn(null)} />
            </Card>
          ) : (
            <Botao titulo="Novo fornecedor" icone={Plus} variante="fantasma" onPress={() => setNovoForn({ nome: '', fone: '' })} />
          )}
        </View>

        <View className="gap-3">
          <Texto v="tag" cor="inkSoft" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
            Itens
          </Texto>
          {linhas.map((l, i) => {
            const p = l.productId ? porId.get(l.productId) : undefined;
            return (
              <Card key={l.key} className="gap-3">
                {estoqueLigado ? (
                  <View className="gap-2">
                    <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
                      Somar no estoque de
                    </Texto>
                    <Chip
                      rotulo={p ? `${p.name}${p.trackStock ? ` · tem ${formatQuantity(p.stock, p.unit)}` : ''}` : 'Nenhum (não é produto de venda)'}
                      ativo={!!p}
                      onPress={() => (setEscolhendo(escolhendo === l.key ? null : l.key), setBusca(''))}
                    />
                    {escolhendo === l.key ? (
                      <View className="gap-2">
                        <Busca valor={busca} onChange={setBusca} dica="Buscar produto" />
                        {p ? <Botao titulo="Não é produto de venda" variante="fantasma" onPress={() => (mudar(l.key, { productId: null }), setEscolhendo(null))} /> : null}
                        <View className="flex-row flex-wrap gap-2">
                          {resultados.map((r) => (
                            <Chip key={r.id} rotulo={`${r.name}${r.trackStock ? ` · tem ${formatQuantity(r.stock, r.unit)}` : ''}`} ativo={r.id === l.productId} onPress={() => escolher(l.key, r)} />
                          ))}
                        </View>
                      </View>
                    ) : null}
                  </View>
                ) : null}
                {!p ? <Campo rotulo={`Nome do item ${i + 1}`} value={l.description} onChangeText={(t) => mudar(l.key, { description: t })} placeholder="Ex.: Caixa de papelão M" /> : null}
                <Campo rotulo={`Quantidade do item ${i + 1}`} keyboardType={p && !unitAllowsFraction(p.unit) ? 'number-pad' : 'decimal-pad'} value={l.quantidade} onChangeText={(t) => mudar(l.key, { quantidade: t })} />
                <CampoMoeda rotulo={`Valor unitário do item ${i + 1}`} valor={l.unitCostCents} onChange={(v) => mudar(l.key, { unitCostCents: v })} />
                {linhas.length > 1 ? <Botao titulo={`Remover item ${i + 1}`} variante="fantasma" onPress={() => setLinhas((ls) => ls.filter((x) => x.key !== l.key))} /> : null}
              </Card>
            );
          })}
          {erros.lines ? (
            <Texto accessibilityRole="alert" v="legenda" cor="erroInk">
              {erros.lines}
            </Texto>
          ) : null}
          <Botao
            titulo="Adicionar item"
            icone={Plus}
            variante="secundario"
            onPress={() => setLinhas((ls) => [...ls, { key: Math.max(...ls.map((x) => x.key)) + 1, productId: null, description: '', quantidade: '', unitCostCents: 0 }])}
          />
        </View>

        <View className="gap-2">
          <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
            Forma de pagamento
          </Texto>
          <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Forma de pagamento">
            {PURCHASE_PAYMENTS.map((f) => (
              <Chip key={f} rotulo={f} ativo={pagamento === f} onPress={() => setPagamento(f)} />
            ))}
          </View>
          {credito ? <Campo rotulo="Parcelas" keyboardType="number-pad" value={parcelas} onChangeText={setParcelas} erro={erros.installments} /> : null}
          <Campo rotulo="Data da compra" keyboardType="number-pad" value={comprada} onChangeText={(t) => setComprada(mascararData(t))} placeholder="25/12/2026" erro={erros.date} />
          <Campo rotulo="Vencimento (opcional)" keyboardType="number-pad" value={venc} onChangeText={(t) => setVenc(mascararData(t))} placeholder="25/12/2026" erro={erros.due} />
        </View>

        <View className="gap-1">
          {/* As dicas dizem o que acontece com a chave como ela está agora (B4). */}
          <Interruptor rotulo="Já paguei" dica={pago ? 'A compra entra como paga.' : 'A compra fica em “A pagar” até você marcar que pagou.'} valor={pago} onChange={setPago} />
          <Interruptor
            rotulo="Já recebi a mercadoria"
            dica={
              recebido
                ? estoqueLigado
                  ? 'O estoque sobe agora.'
                  : 'Registra que a mercadoria chegou.'
                : estoqueLigado
                  ? 'A compra fica “A caminho” e o estoque sobe quando você marcar que chegou.'
                  : 'A compra fica “A caminho” até você marcar que chegou.'
            }
            valor={recebido}
            onChange={setRecebido}
          />
          {recebido && estoqueLigado ? <Interruptor rotulo="Atualizar o custo dos produtos" dica="Usa o custo médio entre o que já tinha e o que chegou." valor={atualizarCusto} onChange={setAtualizarCusto} /> : null}
        </View>

        {mudancas.map((m) => (
          <Texto key={m.nome} v="legenda" cor="inkSoft">
            {m.nome}: custo {formatBRL(m.de)} → {formatBRL(m.para)}
          </Texto>
        ))}

      </View>
    </Page>
  );
}
