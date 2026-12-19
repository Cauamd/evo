import { PURCHASE_PAYMENTS, formatBRL, formatDate } from '@evo/core';
import { usePermissions, usePurchasesBreakdown, useSuppliers } from '@evo/data';
import { FileSpreadsheet, Receipt, Share2, SlidersHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { compartilharCsv, reais } from '@/lib/csv';
import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { BarrasH, Botao, Card, ErroTela, Estat, ListaSkeleton, PeriodoChips, Seletor, Selo, Sheet, Texto, TituloSecao, Vazio, periodoDe, type Periodo } from '@/ui/evo';

/** O banco entrega até este número de compras no detalhe; os totais contam todas. */
const MAXIMO = 500;

/** Relatório de compras (quem vê custo): totais, por fornecedor, por forma de pagamento e compra a compra. */
export default function RelatorioCompras() {
  const { can, loading } = usePermissions();
  const podeVer = can('see_costs');
  const { data: fornecedores = [] } = useSuppliers();
  const [periodo, setPeriodo] = useState<Periodo>(() => periodoDe('ano'));
  const [fornecedor, setFornecedor] = useState('');
  const [forma, setForma] = useState('');
  const [situacao, setSituacao] = useState<'' | 'pago' | 'pendente'>('');
  const [filtros, setFiltros] = useState(false);
  const r = usePurchasesBreakdown(
    { from: periodo.de, to: periodo.ate, group: 'month', supplierId: fornecedor || null, method: forma || null, paid: situacao === '' ? null : situacao === 'pago', rows: MAXIMO },
    podeVer,
  );

  if (!loading && !podeVer)
    return (
      <Page titulo="Relatório" sub="de compras" voltar>
        <Vazio icone={Receipt} titulo="Compras mostram custo" texto="Só o dono, ou quem tem a permissão de ver custos, abre este relatório." />
      </Page>
    );

  const d = r.data;
  const lista = d?.rows ?? [];
  const quantos = [fornecedor, forma, situacao].filter(Boolean).length;
  const exportar = () =>
    void compartilharCsv(`compras-${periodo.de}-a-${periodo.ate}.csv`, [
      ['Nº', 'Data', 'Fornecedor', 'Itens', 'Total (R$)', 'Pagamento', 'Parcelas', 'Vencimento', 'Situação'],
      ...lista.map((p) => [
        String(p.number),
        formatDate(p.purchasedAt),
        p.supplierName,
        p.items.map((i) => `${i.quantity.toLocaleString('pt-BR')}x ${i.description}`).join(', '),
        reais(p.totalCents),
        p.method ?? '',
        p.installments > 1 ? String(p.installments) : '',
        p.dueDate ? formatDate(p.dueDate) : '',
        p.paid ? 'Pago' : 'Pendente',
      ]),
    ]);

  return (
    <>
      <PageLista
        titulo="Relatório"
        sub="de compras"
        voltar
        sticky={<PeriodoChips valor={periodo} onChange={setPeriodo} />}
        cabecalho={
          d ? (
            <View>
              <View className="gap-3">
                <View className="flex-row gap-3">
                  <Estat rotulo="Comprado" valor={formatBRL(d.totalCents)} />
                  <Estat rotulo="Compras" valor={String(d.count)} />
                </View>
                <View className="flex-row gap-3">
                  <Estat rotulo="Pago" valor={formatBRL(d.paidCents)} tom="sucesso" />
                  <Estat rotulo="A pagar" valor={formatBRL(d.totalCents - d.paidCents)} />
                </View>
              </View>
              {d.count ? (
                <>
                  <TituloSecao>Por fornecedor</TituloSecao>
                  <Card>
                    <BarrasH dados={d.bySupplier.slice(0, 5).map((f) => ({ nome: f.name, valor: f.totalCents }))} />
                  </Card>
                  <TituloSecao>Por forma de pagamento</TituloSecao>
                  <Card>
                    <BarrasH dados={d.byMethod.map((m) => ({ nome: m.method ?? 'Sem forma', valor: m.totalCents }))} />
                  </Card>
                  <TituloSecao acao={<Selo texto={String(d.count)} />}>Compras</TituloSecao>
                  {d.count > lista.length ? (
                    <Texto v="legenda" cor="inkSoft">
                      Mostrando as {lista.length} mais recentes. Use um período menor para ver as outras.
                    </Texto>
                  ) : null}
                </>
              ) : null}
            </View>
          ) : undefined
        }
        data={lista}
        keyExtractor={(p) => p.id}
        onRefresh={() => void r.refetch()}
        refreshing={r.isRefetching}
        vazio={
          r.isLoading || loading ? (
            <ListaSkeleton />
          ) : r.isError ? (
            <ErroTela texto="Não deu para carregar o relatório." onTentar={() => void r.refetch()} />
          ) : (
            <Vazio icone={FileSpreadsheet} titulo="Sem compras no período" texto="Mude o período ou os filtros." />
          )
        }
        renderItem={({ item: p }) => (
          <Card className="flex-row items-start justify-between gap-3">
            <View className="min-w-0 flex-1">
              <Texto v="tag" cor="inkSoft">
                #{p.number} · {formatDate(p.purchasedAt)}
              </Texto>
              <Texto v="corpo" peso={500} numberOfLines={1}>
                {p.supplierName}
              </Texto>
              <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
                {p.method ?? 'Sem forma'}
                {p.installments > 1 ? ` · ${p.installments}×` : ''}
                {p.dueDate ? ` · vence ${formatDate(p.dueDate)}` : ''}
              </Texto>
            </View>
            <View className="items-end gap-1">
              <Texto v="dado" peso={500}>
                {formatBRL(p.totalCents)}
              </Texto>
              <View>
                <Selo texto={p.paid ? 'Pago' : 'Pendente'} tom={p.paid ? 'sucesso' : 'aviso'} />
              </View>
            </View>
          </Card>
        )}
        rodapeFixo={
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Botao titulo={quantos ? `Filtros (${quantos})` : 'Filtros'} tamanho="lg" cheio variante="secundario" icone={SlidersHorizontal} onPress={() => setFiltros(true)} />
            </View>
            <View className="flex-1">
              <Botao titulo="Exportar" tamanho="lg" cheio icone={Share2} desabilitado={!lista.length} onPress={exportar} />
            </View>
          </View>
        }
      />
      <Sheet
        aberta={filtros}
        aoFechar={() => setFiltros(false)}
        titulo="Filtros"
        rodape={
          <View className="flex-row gap-2">
            <Botao titulo="Limpar" variante="fantasma" tamanho="lg" onPress={() => (setFornecedor(''), setForma(''), setSituacao(''))} />
            <View className="flex-1">
              <Botao titulo={`Ver ${d?.count ?? 0} ${d?.count === 1 ? 'compra' : 'compras'}`} tamanho="lg" cheio onPress={() => setFiltros(false)} />
            </View>
          </View>
        }>
        <View className="gap-4 pb-2">
          <Seletor rotulo="Fornecedor" valor={fornecedor} onChange={setFornecedor} opcoes={[{ id: '', rotulo: 'Todos' }, ...fornecedores.map((f) => ({ id: f.id, rotulo: f.name }))]} />
          <Seletor rotulo="Forma de pagamento" valor={forma} onChange={setForma} opcoes={[{ id: '', rotulo: 'Todas' }, ...PURCHASE_PAYMENTS.map((p) => ({ id: p, rotulo: p }))]} />
          <Seletor
            rotulo="Situação"
            valor={situacao}
            onChange={(v) => setSituacao(v as typeof situacao)}
            opcoes={[
              { id: '', rotulo: 'Todas' },
              { id: 'pago', rotulo: 'Pago' },
              { id: 'pendente', rotulo: 'Pendente' },
            ]}
          />
        </View>
      </Sheet>
    </>
  );
}
