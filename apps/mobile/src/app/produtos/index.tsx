import { PRODUCT_KINDS, formatBRL, profitOf, variantLabel, type ProductKind } from '@evo/core';
import { usePermissions, useProducts, useWritable } from '@evo/data';
import { useRouter } from 'expo-router';
import { Package, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { PageLista } from '@/ui/casca/PageLista';
import { BarraEstoque, Botao, Busca, Chips, ErroTela, Interruptor, Linha, ListaSkeleton, Selo, SeloEstoque, Texto, Vazio } from '@/ui/evo';

export default function Produtos() {
  const router = useRouter();
  const { data = [], isLoading, isError, refetch, isRefetching } = useProducts();
  const { can } = usePermissions();
  const escreve = useWritable();
  const verCusto = can('see_costs');
  const [tipo, setTipo] = useState<ProductKind>('product');
  const [q, setQ] = useState('');
  // Inativos ficam fora da lista até a pessoa pedir (F2); abrir o cadastro mostra "Reativar".
  const [inativos, setInativos] = useState(false);
  const doTipo = data.filter((p) => p.kind === tipo);
  const temAtivo = doTipo.some((p) => p.active);
  const qtdInativos = doTipo.filter((p) => !p.active).length;
  const lista = useMemo(
    () =>
      data
        .filter((p) => p.kind === tipo && (inativos || p.active))
        .filter((p) => !q || `${p.name} ${p.categoryName} ${p.sku ?? ''}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [data, tipo, q, inativos],
  );
  const podeEditar = can('edit_products') && escreve;
  const novo = () => router.push({ pathname: '/produtos/form', params: { tipo } });

  return (
    <PageLista
      titulo="Produtos"
      voltar
      hero={
        <View className="gap-4">
          <Chips rotulo="Tipo" valor={tipo} onChange={setTipo} opcoes={PRODUCT_KINDS.map((k) => ({ id: k.value, rotulo: k.plural }))} />
          {podeEditar ? <Botao titulo="Novo cadastro" icone={Plus} onPress={novo} /> : null}
        </View>
      }
      sticky={
        <View className="gap-1">
          <Busca valor={q} onChange={setQ} dica="Buscar por nome, código ou categoria" />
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
        ) : !q && !temAtivo && qtdInativos > 0 && !inativos ? (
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
            titulo={q ? 'Nada encontrado' : 'Nenhum cadastro ainda'}
            texto={q ? 'Tente outro nome.' : 'Cadastre o primeiro em 20 segundos: nome, preço e quanto tem em estoque.'}
            acao={podeEditar && !q ? <Botao titulo="Cadastrar" onPress={novo} /> : undefined}
          />
        )
      }
      renderItem={({ item: p }) => {
        const lucro = verCusto && p.kind !== 'supply' && p.costCents != null && p.priceCents > 0 ? profitOf(p.priceCents, p.costCents) : null;
        return (
          <Linha
            titulo={p.name}
            detalhe={
              <View className="gap-1.5">
                <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
                  {[p.kind !== 'supply' ? formatBRL(p.priceCents) : null, p.parentId ? `variação ${variantLabel(p.variant)}`.trim() : p.categoryName || null].filter(Boolean).join(' · ') ||
                    'Sem categoria'}
                </Texto>
                {lucro ? (
                  <Texto v="legenda" cor={lucro.profitCents < 0 ? 'erroInk' : 'sucessoInk'}>
                    Lucro {formatBRL(lucro.profitCents)} ({lucro.percent.toFixed(0)}%)
                  </Texto>
                ) : null}
                <BarraEstoque p={p} />
              </View>
            }
            direita={p.active ? <SeloEstoque p={p} /> : <Selo texto="Inativo" tom="neutro" />}
            onPress={podeEditar ? () => router.push(rota(`/produtos/form?id=${p.id}`)) : undefined}
          />
        );
      }}
    />
  );
}
