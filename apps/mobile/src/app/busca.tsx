import { mascararTelefone } from '@evo/core';
import { useCustomers, useModules, useProducts } from '@evo/data';
import { useRouter } from 'expo-router';
import { Package, Search, UsersRound } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { Avatar, Busca, Card, Linha, Texto, Vazio } from '@/ui/evo';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View className="gap-2">
      <Texto v="tag" cor="inkSoft" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
        {titulo}
      </Texto>
      <Card className="py-1">{children}</Card>
    </View>
  );
}

/** Busca global: clientes e produtos (só dos módulos ligados), por nome, telefone, código ou categoria. */
export default function BuscaGlobal() {
  const router = useRouter();
  const { has } = useModules();
  const [q, setQ] = useState('');
  const clientes = useCustomers();
  const produtos = useProducts();
  const termo = norm(q.trim());

  const achouClientes = useMemo(
    () => (!termo || !has('customers') ? [] : (clientes.data ?? []).filter((c) => c.active && (norm(c.name).includes(termo) || (c.phone ?? '').replace(/\D/g, '').includes(termo.replace(/\D/g, '') || '§') || norm(c.email ?? '').includes(termo))).slice(0, 8)),
    [termo, clientes.data, has],
  );
  const achouProdutos = useMemo(
    () => (!termo || !has('products') ? [] : (produtos.data ?? []).filter((p) => p.active && (norm(p.name).includes(termo) || norm(p.sku ?? '').includes(termo) || (p.barcode ?? '').includes(termo) || norm(p.categoryName).includes(termo))).slice(0, 8)),
    [termo, produtos.data, has],
  );
  const nada = termo.length > 0 && !achouClientes.length && !achouProdutos.length;

  return (
    <Page titulo="Buscar" voltar semIcones sticky={<Busca valor={q} onChange={setQ} dica="Cliente, produto, telefone ou código" />}>
      <View className="gap-5">
        {!termo ? <Vazio icone={Search} titulo="O que você procura?" texto="Digite parte do nome, o telefone ou o código do produto." /> : null}
        {nada ? <Vazio icone={Search} titulo="Nada encontrado" texto="Confira o que digitou ou tente só um pedaço do nome." /> : null}
        {achouClientes.length ? (
          <Grupo titulo="Clientes">
            {achouClientes.map((c) => (
              <Linha key={c.id} titulo={c.name} detalhe={c.phone ? mascararTelefone(c.phone) : 'Sem telefone'} esquerda={<Avatar nome={c.name} />} onPress={() => router.push(rota(`/clientes/${c.id}`))} />
            ))}
          </Grupo>
        ) : null}
        {achouProdutos.length ? (
          <Grupo titulo="Produtos">
            {achouProdutos.map((p) => (
              <Linha key={p.id} titulo={p.name} detalhe={p.categoryName || 'Sem categoria'} esquerda={<Package size={22} color="#6f72d1" />} onPress={() => router.push(rota(`/produtos/form?id=${p.id}`))} />
            ))}
          </Grupo>
        ) : null}
        {!has('customers') && !has('products') ? <Vazio icone={UsersRound} titulo="Nenhum módulo para buscar" texto="Ligue Clientes ou Produtos em Mais, Módulos." /> : null}
      </View>
    </Page>
  );
}
