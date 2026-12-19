import { PRODUCT_KINDS, formatBRL, stockStatus, variantLabel, type ProductKind } from '@evo/core';
import { useDeleteProduct, usePermissions, useProducts, useSetProductActive, useWritable, type Product } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertTriangle, Package, Plus, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { rota } from '@/lib/ir';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, BarraEstoque, Botao, BotaoIcone, Busca, Card, Chips, Confirmar, Deslizavel, ErroTela, Icone, Interruptor, ListaSkeleton, Lucro, Selo, SeloEstoque, Texto, Vazio, avisar } from '@/ui/evo';

type Estoque = 'todos' | 'baixo' | 'sem';

/** Produtos: categoria e estoque como filtros; deslizar exclui (ou inativa, se já tem movimento). */
export default function Produtos() {
  const router = useRouter();
  const { data = [], isLoading, isError, refetch, isRefetching } = useProducts();
  const { can } = usePermissions();
  const escreve = useWritable();
  const verCusto = can('see_costs');
  const [tipo, setTipo] = useState<ProductKind>('product');
  const { filtro } = useLocalSearchParams<{ filtro?: string }>();
  const [cat, setCat] = useState('todas');
  const [estoque, setEstoque] = useState<Estoque>(filtro === 'baixo' || filtro === 'sem' ? filtro : 'todos');
  const [alvo, setAlvo] = useState<Product | null>(null);
  const [soInativar, setSoInativar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const excluir = useDeleteProduct();
  const inativar = useSetProductActive();
  const [q, setQ] = useState('');
  // Inativos ficam fora da lista até a pessoa pedir (F2); abrir o cadastro mostra "Reativar".
  const [inativos, setInativos] = useState(false);
  const doTipo = data.filter((p) => p.kind === tipo);
  const categorias = [...new Set(doTipo.map((p) => p.categoryName).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const situacao = (p: Product) => (p.trackStock ? stockStatus(p.stock, p.minStock) : 'ok');
  const ativos = doTipo.filter((p) => p.active);
  const filtrado = !!q || cat !== 'todas' || estoque !== 'todos';
  const temAtivo = doTipo.some((p) => p.active);
  const qtdInativos = doTipo.filter((p) => !p.active).length;
  const lista = useMemo(
    () =>
      data
        .filter((p) => p.kind === tipo && (inativos || p.active))
        .filter((p) => !q || `${p.name} ${p.categoryName} ${p.sku ?? ''}`.toLowerCase().includes(q.toLowerCase()))
        .filter((p) => cat === 'todas' || p.categoryName === cat)
        .filter((p) => {
          if (estoque === 'todos') return true;
          const s = p.trackStock ? stockStatus(p.stock, p.minStock) : 'ok';
          return estoque === 'sem' ? s === 'out' : s !== 'ok';
        })
        .sort((a, b) => a.name.localeCompare(b.name)),
    [data, tipo, q, inativos, cat, estoque],
  );
  const podeEditar = can('edit_products') && escreve;
  const novo = () => router.push({ pathname: '/produtos/form', params: { tipo } });

  const fechar = () => {
    setAlvo(null);
    setSoInativar(false);
    setErro(null);
  };
  const confirmar = async () => {
    if (!alvo) return;
    setErro(null);
    try {
      if (soInativar) await inativar.mutateAsync({ id: alvo.id, active: false });
      else await excluir.mutateAsync(alvo.id);
      avisar(soInativar ? 'Cadastro inativado' : 'Cadastro excluído', { detalhe: alvo.name });
      fechar();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Não deu para excluir.';
      // Com venda, compra ou estoque registrado o banco não apaga: oferece inativar.
      if (/inativ/i.test(msg)) setSoInativar(true);
      setErro(msg);
    }
  };

  return (
    <>
    <PageLista
      titulo="Produtos"
      voltar
      acoes={podeEditar ? <BotaoIcone rotulo="Novo cadastro" icone={Plus} cor="lavClara" onPress={novo} /> : undefined}
      hero={<Chips rotulo="Tipo" valor={tipo} onChange={(t) => (setTipo(t), setCat('todas'))} opcoes={PRODUCT_KINDS.map((k) => ({ id: k.value, rotulo: k.plural }))} />}
      sticky={
        <View className="gap-3">
          <Busca valor={q} onChange={setQ} dica="Buscar por nome, código ou categoria" />
          {categorias.length ? <Chips rotulo="Categoria" valor={cat} onChange={setCat} opcoes={[{ id: 'todas', rotulo: 'Todas' }, ...categorias.map((c) => ({ id: c, rotulo: c }))]} /> : null}
          {tipo !== 'service' ? (
            <Chips
              rotulo="Estoque"
              valor={estoque}
              onChange={setEstoque}
              opcoes={[
                { id: 'todos', rotulo: 'Todo estoque' },
                { id: 'baixo', rotulo: 'Acabando', contagem: ativos.filter((p) => situacao(p) !== 'ok').length },
                { id: 'sem', rotulo: 'Zerados', contagem: ativos.filter((p) => situacao(p) === 'out').length },
              ]}
            />
          ) : null}
          {qtdInativos > 0 ? <Interruptor rotulo={`Mostrar inativos (${qtdInativos})`} valor={inativos} onChange={setInativos} /> : null}
        </View>
      }
      data={lista}
      keyExtractor={(p) => p.id}
      onRefresh={() => void refetch()}
      refreshing={isRefetching}
      vazio={
        isLoading ? (
          <ListaSkeleton />
        ) : isError ? (
          <ErroTela texto="Não deu para carregar os produtos." onTentar={() => void refetch()} />
        ) : !filtrado && !temAtivo && qtdInativos > 0 && !inativos ? (
          // D18: só há inativos deste tipo; "cadastre o primeiro" seria falso.
          <Vazio
            icone={Package}
            titulo="Nenhum cadastro ativo"
            texto={`${qtdInativos === 1 ? 'Há 1 inativo' : `Há ${qtdInativos} inativos`}. Reative pelo cadastro ou crie um novo.`}
            acao={<Botao titulo="Mostrar inativos" variante="secundario" onPress={() => setInativos(true)} />}
          />
        ) : (
          <Vazio
            icone={Package}
            titulo={filtrado ? 'Nada com esses filtros' : 'Nenhum cadastro ainda'}
            texto={filtrado ? 'Mude a busca, a categoria ou o filtro de estoque.' : 'Cadastre o primeiro em 20 segundos: nome, preço e quanto tem em estoque.'}
            acao={podeEditar && !filtrado ? <Botao titulo="Cadastrar" onPress={novo} /> : undefined}
          />
        )
      }
      renderItem={({ item: p }) => {
        const comLucro = verCusto && p.kind !== 'supply' && p.costCents != null && p.priceCents > 0;
        const detalhe = p.parentId ? `variação ${variantLabel(p.variant)}`.trim() : '';
        return (
          <Deslizavel aDireita={podeEditar && p.active ? { rotulo: 'Excluir', icone: Trash2, tom: 'erro', onAcao: () => setAlvo(p) } : undefined}>
            <Card className={`p-0 ${p.active ? '' : 'opacity-60'}`}>
              <Pressable
                accessibilityRole={podeEditar ? 'button' : 'text'}
                disabled={!podeEditar}
                onPress={() => router.push(rota(`/produtos/form?id=${p.id}`))}
                className="gap-2 rounded-card p-4 active:bg-lav-clara">
                <View className="flex-row items-start gap-3">
                  <View className="min-w-0 flex-1 gap-1.5">
                    <Selo texto={p.categoryName || 'Sem categoria'} tom="neutro" />
                    <Texto v="corpo" peso={500}>
                      {p.name}
                    </Texto>
                    {detalhe ? (
                      <Texto v="legenda" cor="inkSoft">
                        {detalhe}
                      </Texto>
                    ) : null}
                  </View>
                  <View className="items-end">
                    {p.kind !== 'supply' ? (
                      <Texto v="dado" peso={500} style={{ fontSize: 17 }}>
                        {formatBRL(p.priceCents)}
                      </Texto>
                    ) : null}
                    {verCusto && p.costCents != null ? (
                      <Texto v="legenda" cor="inkSoft">
                        custo {formatBRL(p.costCents)}
                      </Texto>
                    ) : null}
                  </View>
                </View>
                <View className="flex-row items-center justify-between gap-2">
                  {comLucro ? <Lucro vendidoCents={p.priceCents} custoCents={p.costCents ?? 0} /> : <View />}
                  {p.active ? <SeloEstoque p={p} /> : <Selo texto="Inativo" tom="neutro" />}
                </View>
                <BarraEstoque p={p} />
                {comLucro && p.priceCents < (p.costCents ?? 0) ? (
                  <View className="flex-row items-center gap-1.5">
                    <Icone icone={AlertTriangle} tamanho={16} cor="erroInk" />
                    <Texto v="legenda" cor="erroInk" peso={500}>
                      Vendendo abaixo do custo
                    </Texto>
                  </View>
                ) : null}
              </Pressable>
            </Card>
          </Deslizavel>
        );
      }}
    />
      <Confirmar
        aberta={!!alvo}
        aoFechar={fechar}
        titulo={`${soInativar ? 'Inativar' : 'Excluir'} ${alvo?.name ?? ''}?`}
        texto={soInativar ? 'Este cadastro já tem movimento, então não pode ser apagado. Inativar tira ele das listas e mantém o histórico.' : 'O cadastro é apagado de vez. Se já tiver venda ou estoque, o app oferece inativar.'}
        rotuloConfirmar={soInativar ? 'Inativar' : 'Excluir'}
        onConfirmar={() => void confirmar()}
        carregando={excluir.isPending || inativar.isPending}>
        {erro && !soInativar ? <Aviso tom="erro" texto={erro} /> : null}
      </Confirmar>
    </>
  );
}
