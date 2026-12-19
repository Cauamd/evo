import { formatBRL, formatQuantity, movementLabel, stockStatus } from '@evo/core';
import { useModuleLevel, useModules, usePermissions, useProducts, useRecentMovements, useWritable, type Product } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowDownToLine, ClipboardList, History, PackageOpen, ShoppingBasket, SlidersHorizontal } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { rota } from '@/lib/ir';
import { useCasca } from '@/ui/casca/CascaContext';
import { PageLista } from '@/ui/casca/PageLista';
import { BarraEstoque, Botao, BotaoIcone, Busca, Card, Chips, ErroTela, Estat, ListaSkeleton, MiniBotao, SeloEstoque, Selo, Texto, TituloSecao, Vazio } from '@/ui/evo';
import { Diferenca, FolhaHistorico, FolhaMovimentar, tomDoMovimento, type AlvoMovimento, type TipoMovimento } from '@/ui/estoque/Movimentar';

type Filtro = 'todos' | 'baixo' | 'sem';

/** Estoque: saldo de cada produto, movimentação manual, histórico e últimas movimentações. */
export default function Estoque() {
  const router = useRouter();
  const { ajustar } = useLocalSearchParams<{ ajustar?: string }>();
  const { data = [], isLoading, isError, refetch, isRefetching } = useProducts();
  const recentes = useRecentMovements(8);
  const { has } = useModules();
  const { can } = usePermissions();
  const escreve = useWritable();
  const { liberar } = useCasca();
  const contagem = useModuleLevel('stock', 'avancado');
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [mov, setMov] = useState<AlvoMovimento>({ chave: 0, aberta: !!ajustar, ...(ajustar ? { produtoId: ajustar, tipo: 'count' } : {}) });
  const [historico, setHistorico] = useState<{ aberta: boolean; produto: Product } | null>(null);

  const controlados = useMemo(() => {
    // Modelo com variação não tem saldo próprio: quem tem é a variação.
    const modelos = new Set(data.filter((p) => p.parentId && p.active).map((p) => p.parentId));
    return data.filter((p) => p.trackStock && p.active && !modelos.has(p.id)).sort((a, b) => a.name.localeCompare(b.name));
  }, [data]);
  const situacao = (p: Product) => stockStatus(p.stock, p.minStock);
  const baixo = controlados.filter((p) => situacao(p) === 'low').length;
  const sem = controlados.filter((p) => situacao(p) === 'out').length;
  const termo = q.trim().toLowerCase();
  const lista = controlados
    .filter((p) => !termo || `${p.name} ${p.categoryName}`.toLowerCase().includes(termo))
    .filter((p) => filtro === 'todos' || situacao(p) === (filtro === 'baixo' ? 'low' : 'out'));
  const veCusto = can('see_costs');
  const podeMexer = can('adjust_stock') && escreve;
  const unidades = controlados.reduce((s, p) => s + Math.max(0, p.stock), 0);
  const valorCusto = controlados.reduce((s, p) => s + Math.max(0, p.stock) * (p.costCents ?? 0), 0);
  // Insumo não é vendido: entra no valor do estoque, mas não no lucro previsto.
  const lucro = controlados.filter((p) => p.kind === 'product').reduce((s, p) => s + Math.max(0, p.stock) * (p.priceCents - (p.costCents ?? 0)), 0);
  const abrir = (tipo: TipoMovimento, produtoId?: string) => setMov((m) => ({ chave: m.chave + 1, aberta: true, tipo, ...(produtoId ? { produtoId } : {}) }));
  const nomeDe = (id: string) => data.find((p) => p.id === id);

  return (
    <>
      <PageLista
        titulo="Estoque"
        voltar
        acoes={podeMexer ? <BotaoIcone rotulo="Inventário" icone={ClipboardList} cor="lavClara" onPress={() => (contagem ? router.push(rota('/estoque/contagem')) : liberar({ tipo: 'modulo', modulo: 'stock', nivel: 'avancado' }))} /> : undefined}
        sticky={<Busca valor={q} onChange={setQ} dica="Buscar produto" />}
        cabecalho={
          <View className="gap-4">
            <View className="flex-row gap-3">
              <Estat rotulo="Unidades" valor={unidades.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} dica={baixo + sem ? `${baixo + sem} abaixo do mínimo` : 'Tudo em dia'} {...(baixo + sem ? { tom: 'erro' as const } : {})} />
              {veCusto ? <Estat rotulo="Valor em estoque (custo)" valor={formatBRL(valorCusto)} dica={`Lucro previsto ${formatBRL(lucro)}`} /> : <Estat rotulo="Produtos" valor={String(controlados.length)} />}
            </View>
            {has('purchases') && veCusto ? <Botao titulo="O que repor" icone={ShoppingBasket} variante="secundario" cheio onPress={() => router.push({ pathname: '/compras', params: { aba: 'repor' } })} /> : null}
            <Chips
              rotulo="Filtrar estoque"
              valor={filtro}
              onChange={setFiltro}
              opcoes={[
                { id: 'todos', rotulo: 'Todos', contagem: controlados.length },
                { id: 'baixo', rotulo: 'Baixo', contagem: baixo },
                { id: 'sem', rotulo: 'Sem estoque', contagem: sem },
              ]}
            />
          </View>
        }
        rodapeFixo={podeMexer && controlados.length ? <Botao titulo="Registrar entrada" tamanho="lg" cheio icone={ArrowDownToLine} onPress={() => abrir('entry')} /> : undefined}
        data={lista}
        keyExtractor={(p) => p.id}
        onRefresh={() => void refetch()}
        refreshing={isRefetching}
        vazio={
          isLoading ? (
            <ListaSkeleton />
          ) : isError ? (
            <ErroTela texto="Não deu para carregar o estoque." onTentar={() => void refetch()} />
          ) : (
            <Vazio icone={PackageOpen} titulo="Nada por aqui" texto={controlados.length ? (termo ? 'Nenhum produto com esse nome.' : 'Tente outro filtro.') : 'Cadastre produtos com "Controlar estoque" ligado.'} />
          )
        }
        renderItem={({ item: p }) => (
          <Card className="p-3.5">
            <Pressable accessibilityRole="button" accessibilityLabel={`${p.name}, ${formatQuantity(p.stock, p.unit)}`} onPress={() => router.push(rota(`/estoque/${p.id}`))} className="min-h-11 flex-row items-center gap-3">
              <View className="min-w-0 flex-1">
                <Texto v="corpo" peso={500} numberOfLines={1}>
                  {p.name}
                </Texto>
                <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
                  {p.kind === 'supply' ? 'Insumo' : p.categoryName || 'Produto'} · mínimo {formatQuantity(p.minStock, p.unit)}
                </Texto>
              </View>
              <SeloEstoque p={p} />
            </Pressable>
            <View className="mt-1">
              <BarraEstoque p={p} />
            </View>
            <View className="mt-3 flex-row gap-2">
              {podeMexer ? <MiniBotao titulo="Movimentar" rotulo={`Movimentar ${p.name}`} icone={SlidersHorizontal} onPress={() => abrir('entry', p.id)} /> : null}
              <MiniBotao titulo="Histórico" rotulo={`Histórico de ${p.name}`} icone={History} onPress={() => setHistorico({ aberta: true, produto: p })} />
            </View>
          </Card>
        )}
        pe={
          recentes.data?.length ? (
            <View>
              <TituloSecao>Últimas movimentações</TituloSecao>
              <View className="gap-2">
                {recentes.data.map((m) => (
                  <View key={m.id} className="flex-row items-center gap-3 rounded-[14px] bg-white px-3 py-2.5">
                    <Selo texto={movementLabel(m.kind, m.reason)} tom={tomDoMovimento(m.kind, m.reason)} />
                    <Texto v="corpo" numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>
                      {nomeDe(m.productId)?.name ?? 'Produto'}
                    </Texto>
                    <Diferenca quantidade={m.quantity} unidade={nomeDe(m.productId)?.unit ?? 'un'} />
                  </View>
                ))}
              </View>
            </View>
          ) : undefined
        }
      />
      {controlados.length ? (
        <FolhaMovimentar
          key={mov.chave}
          aberta={mov.aberta}
          aoFechar={() => setMov((m) => ({ ...m, aberta: false }))}
          produtos={controlados}
          {...(mov.produtoId ? { produtoId: mov.produtoId } : {})}
          {...(mov.tipo ? { tipo: mov.tipo } : {})}
        />
      ) : null}
      {historico ? <FolhaHistorico key={historico.produto.id} produto={historico.produto} aberta={historico.aberta} aoFechar={() => setHistorico((h) => (h ? { ...h, aberta: false } : h))} /> : null}
    </>
  );
}
