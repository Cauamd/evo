import { FUNNEL_STAGES, mascararTelefone } from '@evo/core';
import { useCustomers, useModules } from '@evo/data';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, Text } from 'react-native';

import { Botao } from '@/ui/primitives';
import { BotaoIcone, Busca, ErroCarregar, Item, Selo, Tela, Vazio } from '@/ui/kit';

export default function Clientes() {
  const router = useRouter();
  const { data = [], isLoading, isError, refetch, isRefetching } = useCustomers();
  const { has } = useModules();
  const [q, setQ] = useState('');
  const lista = useMemo(() => {
    const t = q.toLowerCase();
    const dig = q.replace(/\D/g, '');
    return data
      .filter((c) => c.active)
      .filter((c) => !q || c.name.toLowerCase().includes(t) || (dig && ((c.phone ?? '').includes(dig) || (c.document ?? '').includes(dig))))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data, q]);

  return (
    <Tela titulo="Clientes" voltar={false} acao={<BotaoIcone icone="add" rotulo="Novo cliente" onPress={() => router.push('/clientes/form')} />}>
      <Busca valor={q} onChange={setQ} dica="Buscar por nome, telefone ou documento" />
      <FlatList
        data={lista}
        keyExtractor={(c) => c.id}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor="#a8a3e3" />}
        ListEmptyComponent={
          isLoading ? (
            <Text className="py-10 text-center text-lav-suave">Carregando…</Text>
          ) : isError ? (
            <ErroCarregar texto="Não deu para carregar os clientes." onTentar={() => void refetch()} />
          ) : (
            <Vazio
              titulo={q ? 'Nenhum cliente encontrado' : 'Nenhum cliente ainda'}
              texto={q ? 'Confira o que digitou.' : 'Cadastre o primeiro em 30 segundos. Só o nome já basta.'}
              acao={q ? null : <Botao titulo="Cadastrar cliente" onPress={() => router.push('/clientes/form')} />}
            />
          )
        }
        renderItem={({ item: c }) => (
          <Item
            titulo={c.name}
            detalhe={c.phone ? mascararTelefone(c.phone) : c.address.city || 'Sem telefone'}
            direita={has('funnel') ? <Selo texto={FUNNEL_STAGES.find((s) => s.value === c.stage)?.label ?? ''} tom={c.stage === 'done' ? 'sucesso' : 'neutro'} /> : null}
            onPress={() => router.push(`/clientes/${c.id}`)}
          />
        )}
      />
    </Tela>
  );
}
