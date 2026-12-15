import { FUNNEL_STAGES, mascararTelefone } from '@evo/core';
import { useCompany, useCustomers, useDeleteCustomer, useModules, useSetCustomerActive, useWritable } from '@evo/data';
import { useRouter } from 'expo-router';
import { Plus, RotateCcw, ShoppingCart, Trash2, Users } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { recado } from '@/lib/recado';
import { rota } from '@/lib/ir';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, Avatar, Botao, Busca, Confirmar, Deslizavel, ErroTela, Interruptor, Linha, ListaSkeleton, Selo, Vazio } from '@/ui/evo';

type Cliente = NonNullable<ReturnType<typeof useCustomers>['data']>[number];

/** Clientes: busca, avatar com iniciais e deslizar (direita: vender, esquerda: excluir). */
export default function Clientes() {
  const router = useRouter();
  const { data = [], isLoading, isError, refetch, isRefetching } = useCustomers();
  const { has } = useModules();
  const escreve = useWritable();
  const { active } = useCompany();
  const excluir = useDeleteCustomer();
  const inativar = useSetCustomerActive();
  const [q, setQ] = useState('');
  const [alvo, setAlvo] = useState<Cliente | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [soInativar, setSoInativar] = useState(false);
  // Inativos ficam fora da lista até a pessoa pedir (F2); no inativo, deslizar mostra "Reativar".
  const [inativos, setInativos] = useState(false);
  const qtdInativos = data.filter((c) => !c.active).length;
  const temAtivo = data.some((c) => c.active);
  const pode = escreve;
  // Excluir é do dono: o funcionário cadastra e edita, mas não apaga.
  const dono = active?.role === 'owner';

  const lista = useMemo(() => {
    const t = q.toLowerCase();
    const dig = q.replace(/\D/g, '');
    return data
      .filter((c) => inativos || c.active)
      .filter((c) => !q || c.name.toLowerCase().includes(t) || (dig && ((c.phone ?? '').includes(dig) || (c.document ?? '').includes(dig))))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data, q, inativos]);

  const vender = (c: Cliente) => {
    recado.deixarCliente({ id: c.id, name: c.name });
    router.push(rota('/vendas/nova'));
  };
  const fechar = () => {
    setAlvo(null);
    setErro(null);
    setSoInativar(false);
  };
  const confirmar = async () => {
    if (!alvo) return;
    setErro(null);
    try {
      if (soInativar) await inativar.mutateAsync({ id: alvo.id, active: false });
      else await excluir.mutateAsync(alvo.id);
      fechar();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Não deu para excluir.';
      // Cliente com compras não pode ser apagado: oferece inativar (some da lista, histórico fica).
      if (/inative/i.test(msg)) setSoInativar(true);
      setErro(msg);
    }
  };

  return (
    <>
      <PageLista
        emAbas
        titulo="Clientes"
        hero={pode ? <Botao titulo="Novo cliente" icone={Plus} onPress={() => router.push(rota('/clientes/form'))} /> : undefined}
        sticky={
          <View className="gap-1">
            <Busca valor={q} onChange={setQ} dica="Buscar por nome, telefone ou documento" />
            {qtdInativos > 0 ? <Interruptor rotulo={`Mostrar inativos (${qtdInativos})`} valor={inativos} onChange={setInativos} /> : null}
          </View>
        }
        data={lista}
        keyExtractor={(c) => c.id}
        onRefresh={() => void refetch()}
        refreshing={isRefetching}
        vazio={
          isLoading ? (
            <ListaSkeleton />
          ) : isError ? (
            <ErroTela texto="Não deu para carregar os clientes." onTentar={() => void refetch()} />
          ) : !q && !temAtivo && qtdInativos > 0 && !inativos ? (
            // D18: só há inativos; "cadastre o primeiro" seria falso.
            <Vazio
              icone={Users}
              titulo="Nenhum cliente ativo"
              texto={`${qtdInativos === 1 ? 'Há 1 inativo' : `Há ${qtdInativos} inativos`}. Reative ou cadastre um novo.`}
              acao={<Botao titulo="Mostrar inativos" variante="secundario" onPress={() => setInativos(true)} />}
            />
          ) : (
            <Vazio
              icone={Users}
              titulo={q ? 'Nenhum cliente encontrado' : 'Nenhum cliente ainda'}
              texto={q ? 'Confira o que digitou.' : 'Cadastre o primeiro em 30 segundos. Só o nome já basta.'}
              acao={q || !pode ? undefined : <Botao titulo="Cadastrar cliente" onPress={() => router.push(rota('/clientes/form'))} />}
            />
          )
        }
        renderItem={({ item: c }) => (
          <Deslizavel
            aEsquerda={has('sales') && escreve && c.active ? { rotulo: 'Vender', icone: ShoppingCart, tom: 'sucesso', onAcao: () => vender(c) } : undefined}
            aDireita={
              !c.active
                ? pode
                  ? {
                      rotulo: 'Reativar',
                      icone: RotateCcw,
                      tom: 'sucesso',
                      onAcao: () => void inativar.mutateAsync({ id: c.id, active: true }).catch(() => undefined),
                    }
                  : undefined
                : pode && dono
                  ? { rotulo: 'Excluir', icone: Trash2, tom: 'erro', onAcao: () => setAlvo(c) }
                  : undefined
            }
          >
            <Linha
              titulo={c.name}
              detalhe={c.phone ? mascararTelefone(c.phone) : c.address.city || 'Sem telefone'}
              esquerda={<Avatar nome={c.name} />}
              direita={
                !c.active ? (
                  <Selo texto="Inativo" tom="neutro" />
                ) : has('funnel') ? (
                  <Selo texto={FUNNEL_STAGES.find((s) => s.value === c.stage)?.label ?? ''} tom={c.stage === 'done' ? 'sucesso' : 'neutro'} />
                ) : null
              }
              onPress={() => router.push(rota(`/clientes/${c.id}`))}
            />
          </Deslizavel>
        )}
      />
      <Confirmar
        aberta={!!alvo}
        aoFechar={fechar}
        titulo={soInativar ? `Inativar ${alvo?.name ?? ''}?` : `Excluir ${alvo?.name ?? ''}?`}
        texto={
          soInativar
            ? 'Este cliente já tem compras, então não pode ser apagado. Inativar tira ele da lista e mantém o histórico.'
            : 'O cadastro é apagado de vez. Se o cliente já comprou, o app oferece inativar em vez de excluir.'
        }
        rotuloConfirmar={soInativar ? 'Inativar cliente' : 'Excluir cliente'}
        onConfirmar={() => void confirmar()}
        carregando={excluir.isPending || inativar.isPending}
      >
        {erro && !soInativar ? <Aviso tom="erro" texto={erro} /> : null}
      </Confirmar>
    </>
  );
}
