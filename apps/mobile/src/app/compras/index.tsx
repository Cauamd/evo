import { formatBRL, formatDate, formatQuantity, isoDay } from '@evo/core';
import { useModules, usePermissions, usePurchases, useReceivePurchase, useRestockList, useSetPurchasePaid, useWritable, type Purchase } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CheckCheck, ChevronDown, ChevronUp, PackageCheck, Plus, Receipt, ShoppingBasket } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, Botao, BotaoIcone, Card, Chips, Confirmar, Deslizavel, ErroTela, Icone, Interruptor, Linha, ListaSkeleton, MiniBotao, Selo, Texto, Vazio, avisar } from '@/ui/evo';

type Filtro = 'pendentes' | 'vencidas' | 'pagas' | 'todas' | 'repor';
type Restock = NonNullable<ReturnType<typeof useRestockList>['data']>[number];
type Item = { tipo: 'compra'; compra: Purchase } | { tipo: 'repor'; item: Restock };

const pendente = (p: Purchase) => p.status !== 'canceled' && !p.paidAt;
const vencida = (p: Purchase) => pendente(p) && !!p.dueDate && p.dueDate < isoDay();

/** Compras: o que falta pagar primeiro, deslizar marca como paga, e "O que repor" com a sugestão do estoque. */
export default function Compras() {
  const router = useRouter();
  const { aba } = useLocalSearchParams<{ aba?: string }>();
  const { can, loading: permLoading } = usePermissions();
  const { has } = useModules();
  const escreve = useWritable();
  const [filtro, setFiltro] = useState<Filtro>(aba === 'repor' ? 'repor' : 'pendentes');
  const podeVer = can('see_costs');
  const compras = usePurchases();
  const repor = useRestockList(podeVer);
  const pagar = useSetPurchasePaid();
  const receber = useReceivePurchase();
  const [recebendo, setRecebendo] = useState<Purchase | null>(null);
  const [atualizarCusto, setAtualizarCusto] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  if (permLoading)
    return (
      <Page titulo="Compras" voltar>
        <ListaSkeleton />
      </Page>
    );
  if (!podeVer)
    return (
      <Page titulo="Compras" voltar>
        <Vazio icone={Receipt} titulo="Compras mostram custo" texto="Só o dono, ou quem tem a permissão de ver custos, vê e registra compras. Fale com o dono da empresa." />
      </Page>
    );

  const todas = compras.data ?? [];
  const pendentes = todas.filter(pendente);
  const sugestoes = repor.data ?? [];
  const lista = todas
    .filter((p) => filtro === 'todas' || (filtro === 'pagas' ? p.status !== 'canceled' && !!p.paidAt : filtro === 'vencidas' ? vencida(p) : pendente(p)))
    .sort((a, b) => (filtro === 'pendentes' || filtro === 'vencidas' ? (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') : b.purchasedAt.localeCompare(a.purchasedAt)));
  const dados: Item[] = filtro === 'repor' ? sugestoes.map((item) => ({ tipo: 'repor', item })) : lista.map((compra) => ({ tipo: 'compra', compra }));
  const atual = filtro === 'repor' ? repor : compras;
  const nova = () => router.push(rota('/compras/nova'));
  const marcar = (p: Purchase, paga: boolean) =>
    pagar.mutate(
      { id: p.id, paid: paga },
      {
        onSuccess: () => avisar(paga ? 'Compra paga' : 'Compra voltou a pendente', { detalhe: `#${p.number} · ${formatBRL(p.totalCents)}` }),
        onError: (e) => avisar('Não deu para atualizar', { detalhe: textoErro(e), tom: 'erro' }),
      },
    );
  const confirmarRecebimento = async () => {
    if (!recebendo) return;
    setErro(null);
    try {
      await receber.mutateAsync({ id: recebendo.id, updateCost: atualizarCusto });
      avisar('Mercadoria recebida', { detalhe: has('stock') ? 'Os itens entraram no estoque.' : `Compra #${recebendo.number}` });
      setRecebendo(null);
    } catch (e) {
      setErro(textoErro(e));
    }
  };

  return (
    <>
      <PageLista
        titulo="Compras"
        voltar
        acoes={escreve ? <BotaoIcone rotulo="Nova compra" icone={Plus} cor="lavClara" onPress={nova} /> : undefined}
        sticky={
          <Chips
            rotulo="Situação"
            valor={filtro}
            onChange={setFiltro}
            opcoes={[
              { id: 'pendentes', rotulo: 'Pendentes', contagem: pendentes.length },
              { id: 'vencidas', rotulo: 'Vencidas', contagem: pendentes.filter(vencida).length },
              { id: 'pagas', rotulo: 'Pagas' },
              { id: 'todas', rotulo: 'Todas' },
              { id: 'repor', rotulo: 'O que repor', contagem: sugestoes.length },
            ]}
          />
        }
        cabecalho={
          filtro === 'repor' ? undefined : (
            <Card className="flex-row items-center justify-between gap-3">
              <View>
                <Texto v="legenda" cor="inkSoft">
                  A pagar
                </Texto>
                <Texto v="dado" peso={500} style={{ fontSize: 20, lineHeight: 28 }}>
                  {formatBRL(pendentes.reduce((s, p) => s + p.totalCents, 0))}
                </Texto>
              </View>
              {escreve ? (
                <Texto v="legenda" cor="inkSoft" className="text-right" style={{ flexShrink: 1 }}>
                  Deslize para a direita{'\n'}para marcar como pago
                </Texto>
              ) : null}
            </Card>
          )
        }
        data={dados}
        keyExtractor={(l) => (l.tipo === 'compra' ? l.compra.id : l.item.productId)}
        onRefresh={() => void atual.refetch()}
        refreshing={atual.isRefetching}
        vazio={
          atual.isLoading ? (
            <ListaSkeleton />
          ) : atual.isError ? (
            <ErroTela texto="Não deu para carregar a lista." onTentar={() => void atual.refetch()} />
          ) : filtro === 'repor' ? (
            <Vazio icone={ShoppingBasket} titulo="Nada para repor" texto="Quando um item chegar no estoque mínimo, ele aparece aqui com a quantidade sugerida." />
          ) : (
            <Vazio
              icone={Receipt}
              titulo={todas.length ? 'Nada por aqui' : 'Nenhuma compra ainda'}
              texto={!todas.length ? 'Registre o que você compra dos fornecedores. Ao receber, o estoque sobe sozinho.' : filtro === 'pendentes' ? 'Nenhuma conta a pagar. Tudo em dia.' : 'Nenhuma compra neste filtro.'}
              acao={escreve ? <Botao titulo="Nova compra" variante="secundario" onPress={nova} /> : undefined}
            />
          )
        }
        renderItem={({ item: l }) => {
          if (l.tipo === 'repor') {
            const r = l.item;
            return (
              <Linha
                titulo={r.name}
                detalhe={`Tem ${formatQuantity(r.quantity, r.unit)} · mínimo ${formatQuantity(r.minStock, r.unit)}${r.lastSupplierName ? ` · ${r.lastSupplierName}` : ''}`}
                direita={<Selo texto={`Comprar ${formatQuantity(r.suggested, r.unit)}`} tom="aviso" />}
                onPress={() =>
                  router.push({
                    pathname: '/compras/nova',
                    params: { produto: r.productId, qtd: String(r.suggested), ...(r.lastSupplierId ? { fornecedor: r.lastSupplierId } : {}) },
                  })
                }
              />
            );
          }
          const p = l.compra;
          return (
            <Deslizavel aEsquerda={escreve && pendente(p) ? { rotulo: 'Pago', icone: CheckCheck, tom: 'sucesso', onAcao: () => marcar(p, true) } : undefined}>
              <CartaoCompra p={p} escreve={escreve} ocupado={pagar.isPending} onPagar={(paga) => marcar(p, paga)} onReceber={() => (setRecebendo(p), setErro(null), setAtualizarCusto(true))} />
            </Deslizavel>
          );
        }}
      />
      <Confirmar
        aberta={!!recebendo}
        aoFechar={() => setRecebendo(null)}
        titulo="Recebi a mercadoria"
        texto={`Compra #${recebendo?.number ?? ''}. ${has('stock') ? 'Os itens ligados a um produto entram no estoque agora.' : 'Registra que a mercadoria chegou.'}`}
        rotuloConfirmar="Confirmar recebimento"
        perigo={false}
        onConfirmar={() => void confirmarRecebimento()}
        carregando={receber.isPending}>
        {has('stock') && recebendo?.items.some((i) => i.productId) ? (
          <Interruptor rotulo="Atualizar o custo dos produtos" dica="Usa o custo médio entre o que já tinha e o que chegou. As vendas antigas não mudam." valor={atualizarCusto} onChange={setAtualizarCusto} />
        ) : null}
        {erro ? <Aviso tom="erro" texto={erro} /> : null}
      </Confirmar>
    </>
  );
}

function CartaoCompra({ p, escreve, ocupado, onPagar, onReceber }: { p: Purchase; escreve: boolean; ocupado: boolean; onPagar: (paga: boolean) => void; onReceber: () => void }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const cancelada = p.status === 'canceled';
  const atrasada = vencida(p);
  return (
    <Card className={`p-0 ${cancelada ? 'opacity-60' : ''}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: aberto }}
        accessibilityLabel={`Compra ${p.number}, ${p.supplierName ?? 'sem fornecedor'}, ${formatBRL(p.totalCents)}`}
        onPress={() => setAberto(!aberto)}
        className="flex-row items-start gap-3 rounded-card p-4 active:bg-lav-clara">
        <View className="min-w-0 flex-1">
          <View className="flex-row flex-wrap items-center gap-1.5">
            <Texto v="tag" cor="inkSoft">
              #{p.number}
            </Texto>
            {cancelada ? <Selo texto="Cancelada" tom="neutro" /> : <Selo texto={p.paidAt ? 'Pago' : atrasada ? 'Vencida' : 'Pendente'} tom={p.paidAt ? 'sucesso' : atrasada ? 'erro' : 'aviso'} />}
            {p.receivedAt && !cancelada ? <Selo texto="Recebida" tom="info" /> : null}
          </View>
          <Texto v="corpo" peso={500} numberOfLines={1} className="mt-1">
            {p.supplierName ?? 'Sem fornecedor'}
          </Texto>
          <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
            {p.paymentMethod ?? 'Sem forma de pagamento'}
            {p.installments && p.installments > 1 ? ` · ${p.installments}× de ${formatBRL(Math.round(p.totalCents / p.installments))}` : ''}
          </Texto>
        </View>
        <View className="items-end">
          <Texto v="dado" peso={500}>
            {formatBRL(p.totalCents)}
          </Texto>
          {p.dueDate ? (
            <Texto v="legenda" cor={atrasada ? 'erroInk' : 'inkSoft'} peso={atrasada ? 500 : 400}>
              {atrasada ? 'venceu' : 'vence'} {formatDate(p.dueDate)}
            </Texto>
          ) : null}
          <View className="mt-1">
            <Icone icone={aberto ? ChevronUp : ChevronDown} tamanho={20} cor="inkSoft" />
          </View>
        </View>
      </Pressable>
      {aberto ? (
        <View className="mx-4 border-t border-line-light pb-4">
          {p.items.map((i) => (
            <View key={i.id} className="flex-row items-center justify-between gap-3 border-b border-line-light py-2.5">
              <View className="min-w-0 flex-1">
                <Texto v="corpo" numberOfLines={1} style={{ fontSize: 14 }}>
                  {i.description}
                </Texto>
                <Texto v="legenda" cor="inkSoft">
                  {i.quantity.toLocaleString('pt-BR')} × {formatBRL(i.unitCostCents)}
                </Texto>
              </View>
              <Texto v="dado" style={{ fontSize: 14 }}>
                {formatBRL(i.totalCents)}
              </Texto>
            </View>
          ))}
          <Texto v="legenda" cor="inkSoft" className="mt-2.5">
            Comprada em {formatDate(p.purchasedAt)}
          </Texto>
          <View className="mt-3 flex-row flex-wrap gap-2">
            {escreve && !cancelada ? (
              p.paidAt ? (
                <MiniBotao titulo="Voltar a pendente" desabilitado={ocupado} onPress={() => onPagar(false)} />
              ) : (
                <MiniBotao titulo="Paguei" tom="cheio" icone={CheckCheck} desabilitado={ocupado} onPress={() => onPagar(true)} />
              )
            ) : null}
            {escreve && !cancelada && !p.receivedAt ? <MiniBotao titulo="Recebi" icone={PackageCheck} onPress={onReceber} /> : null}
            <MiniBotao titulo="Ver compra" rotulo={`Ver a compra ${p.number}`} onPress={() => router.push(rota(`/compras/${p.id}`))} />
          </View>
        </View>
      ) : null}
    </Card>
  );
}
