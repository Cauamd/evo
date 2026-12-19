import { PAY_TYPE_LABEL, PROFILE_LABEL, auditText, formatBRL, formatDate, formatDateTime } from '@evo/core';
import { useAddAdvance, useAuditEntries, useCompany, usePayrollAdvances, useSaveEmployee, useTeam, type Employee } from '@evo/data';
import { useRouter } from 'expo-router';
import { History, Plus, UserPlus, UsersRound } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { concluido } from '@/lib/haptica';
import { rota } from '@/lib/ir';
import { avisar, Avatar, Botao, Campo, CampoMoeda, Card, Chips, Confirmar, ErroTela, ListaSkeleton, MiniBotao, Seletor, Selo, Texto, TituloSecao, Vazio } from '@/ui/evo';

/** Só os 3 primeiros números aparecem na lista; o CPF inteiro fica na ficha. */
const cpfEscondido = (cpf: string) => `${cpf.slice(0, 3)}.***.***-**`;

/** Aba Pessoas: fichas da equipe. Desligar tira da agenda sem apagar recibos. */
export function Pessoas({ equipe, aoEditar }: { equipe: Employee[]; aoEditar: (e: Employee | null) => void }) {
  const { active } = useCompany();
  const membros = useTeam(active?.id ?? null).data?.members ?? [];
  const salvar = useSaveEmployee();
  const [desligando, setDesligando] = useState<Employee | null>(null);
  const mudar = (e: Employee, ativo: boolean) =>
    salvar.mutate(
      {
        id: e.id,
        values: {
          name: e.name,
          role: e.role ?? '',
          cpf: e.cpf ?? '',
          phone: e.phone ?? '',
          pixKey: e.pixKey ?? '',
          payType: e.payType,
          amountCents: e.amountCents,
          commissionPct: e.commissionPct,
          payDay: e.payDay,
          active: ativo,
        },
      },
      {
        onSuccess: () => avisar(ativo ? `${e.name} voltou para a equipe` : `${e.name} saiu da agenda`),
        onError: (x) => avisar('Não deu para salvar', { tom: 'erro', detalhe: textoErro(x) }),
        onSettled: () => setDesligando(null),
      },
    );
  return (
    <View className="gap-3">
      <Botao titulo="Novo funcionário" variante="secundario" cheio icone={UserPlus} onPress={() => aoEditar(null)} />
      {equipe.length === 0 ? <Vazio icone={UsersRound} titulo="Ninguém na equipe ainda" texto="Cadastre quem trabalha com você para calcular pagamentos e dar acesso ao sistema." /> : null}
      {equipe.map((e) => {
        const m = membros.find((x) => x.userId === e.userId);
        const ganho = `${PAY_TYPE_LABEL[e.payType]}${e.payType !== 'commission' ? ` ${formatBRL(e.amountCents)}` : ''}${e.commissionPct ? ` + ${String(e.commissionPct).replace('.', ',')}%` : ''}`;
        return (
          <Card key={e.id}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ficha de ${e.name}`} onPress={() => aoEditar(e)} className="min-h-11 flex-row items-center gap-3">
              <Avatar nome={e.name} />
              <View className="min-w-0 flex-1">
                <Texto v="corpo" peso={500} numberOfLines={1}>
                  {e.name}
                </Texto>
                <Texto v="legenda" cor="inkSoft">
                  {[e.role, ganho].filter(Boolean).join(' · ')}
                </Texto>
              </View>
              {!e.active ? <Selo texto="Inativo" /> : null}
            </Pressable>
            <View className="mt-3 flex-row flex-wrap items-center gap-2 border-t border-line-light pt-3">
              {m ? <Selo texto={m.blockedAt ? 'Bloqueado' : 'Com acesso'} tom={m.blockedAt ? 'erro' : 'sucesso'} /> : <Selo texto="Sem acesso ao sistema" />}
              {m ? (
                <Texto v="legenda" cor="inkSoft">
                  {m.role === 'owner' ? 'Dono' : PROFILE_LABEL[m.profile]}
                </Texto>
              ) : null}
              {e.cpf ? (
                <Texto v="legenda" cor="inkSoft">
                  CPF {cpfEscondido(e.cpf)}
                </Texto>
              ) : null}
            </View>
            <View className="mt-3 flex-row gap-2">
              <MiniBotao titulo="Editar" rotulo={`Editar ${e.name}`} onPress={() => aoEditar(e)} />
              {e.active ? (
                <MiniBotao titulo="Desligar" tom="perigo" rotulo={`Desligar ${e.name}`} onPress={() => setDesligando(e)} />
              ) : (
                <MiniBotao titulo="Reativar" rotulo={`Reativar ${e.name}`} carregando={salvar.isPending && salvar.variables?.id === e.id} onPress={() => mudar(e, true)} />
              )}
            </View>
          </Card>
        );
      })}
      <Confirmar
        aberta={!!desligando}
        aoFechar={() => setDesligando(null)}
        titulo={`Desligar ${desligando?.name ?? ''}?`}
        texto="Sai da agenda e dos lembretes. Os pagamentos e recibos antigos continuam guardados, e dá para reativar quando quiser."
        rotuloConfirmar="Desligar"
        carregando={salvar.isPending}
        onConfirmar={() => desligando && mudar(desligando, false)}
      />
    </View>
  );
}

/** Aba Vales: adiantamentos e descontos que saem do próximo pagamento. */
export function Vales({ equipe }: { equipe: Employee[] }) {
  const lista = usePayrollAdvances();
  const lancar = useAddAdvance();
  const ativos = equipe.filter((e) => e.active);
  const [id, setId] = useState('');
  const [tipo, setTipo] = useState<'advance' | 'discount'>('advance');
  const [valor, setValor] = useState(0);
  const [nota, setNota] = useState('');
  const [erro, setErro] = useState('');
  const escolhido = ativos.find((e) => e.id === id) ?? ativos[0];
  const abertos = (lista.data ?? []).filter((a) => !a.paymentId);
  const salvar = () => {
    if (!escolhido) return;
    if (valor <= 0) return setErro('Diga o valor.');
    setErro('');
    lancar.mutate(
      { employeeId: escolhido.id, kind: tipo, amountCents: valor, note: nota.trim() },
      {
        onSuccess: () => {
          concluido();
          avisar(tipo === 'advance' ? 'Vale lançado' : 'Desconto lançado', { detalhe: 'Sai do próximo pagamento.' });
          setValor(0);
          setNota('');
        },
        onError: (e) => setErro(textoErro(e)),
      },
    );
  };
  if (!ativos.length) return <Vazio icone={UsersRound} titulo="Ninguém na equipe ainda" texto="Cadastre um funcionário em Pessoas para lançar vales e descontos." />;
  return (
    <View>
      <Card className="gap-3">
        <Chips
          rotulo="Tipo"
          quebrar
          valor={tipo}
          onChange={setTipo}
          opcoes={[
            { id: 'advance', rotulo: 'Vale (adiantamento)' },
            { id: 'discount', rotulo: 'Desconto' },
          ]}
        />
        <Seletor rotulo="Funcionário" valor={escolhido?.id ?? ''} onChange={setId} opcoes={ativos.map((e) => ({ id: e.id, rotulo: e.name }))} />
        <CampoMoeda rotulo="Valor" valor={valor} onChange={setValor} erro={erro} />
        <Campo rotulo="Observação (opcional)" value={nota} onChangeText={setNota} maxLength={200} />
        <Botao titulo="Lançar" variante="secundario" cheio icone={Plus} carregando={lancar.isPending} onPress={salvar} />
      </Card>
      <TituloSecao>Em aberto</TituloSecao>
      {lista.isLoading ? (
        <ListaSkeleton />
      ) : lista.isError ? (
        <ErroTela onTentar={() => void lista.refetch()} />
      ) : abertos.length === 0 ? (
        <Texto v="legenda" cor="inkSoft">
          Nenhum vale ou desconto em aberto.
        </Texto>
      ) : (
        <View className="gap-2">
          {abertos.map((a) => (
            <Card key={a.id} className="flex-row items-center gap-3 p-3">
              <View className="min-w-0 flex-1">
                <Texto v="corpo" style={{ fontSize: 15 }}>
                  {equipe.find((e) => e.id === a.employeeId)?.name ?? 'Funcionário'}
                </Texto>
                <Texto v="legenda" cor="inkSoft">
                  {[a.kind === 'advance' ? 'Vale' : 'Desconto', formatDate(a.occurredOn), a.note].filter(Boolean).join(' · ')}
                </Texto>
              </View>
              <Texto v="dado" style={{ fontSize: 15 }}>
                {formatBRL(a.amountCents)}
              </Texto>
            </Card>
          ))}
        </View>
      )}
    </View>
  );
}

/** Aba Auditoria: o que a equipe alterou, com filtro por pessoa. */
export function AuditoriaEquipe() {
  const router = useRouter();
  const registro = useAuditEntries(undefined, 200);
  const [quem, setQuem] = useState('todos');
  const todas = registro.data ?? [];
  const pessoas = [...new Map(todas.filter((a) => a.userId).map((a) => [String(a.userId), a.userName])).entries()];
  const linhas = quem === 'todos' ? todas : todas.filter((a) => a.userId === quem);
  if (registro.isLoading) return <ListaSkeleton />;
  if (registro.isError) return <ErroTela onTentar={() => void registro.refetch()} />;
  return (
    <View className="gap-3">
      {pessoas.length > 1 ? (
        <Chips
          rotulo="Filtrar por pessoa"
          valor={quem}
          onChange={setQuem}
          opcoes={[{ id: 'todos', rotulo: 'Todos', contagem: todas.length }, ...pessoas.map(([id, n]) => ({ id, rotulo: (n ?? '').split(' ')[0] ?? '', contagem: todas.filter((a) => a.userId === id).length }))]}
        />
      ) : null}
      {linhas.length === 0 ? (
        <Vazio icone={History} titulo="Nada registrado ainda" texto="Cancelamentos, ajustes, mudanças de preço e de permissões da equipe aparecem aqui." />
      ) : (
        linhas.slice(0, 60).map((a) => (
          <Card key={a.id} className="p-3">
            <Texto v="corpo" style={{ fontSize: 15 }}>
              <Texto v="corpo" peso={500} style={{ fontSize: 15 }}>
                {a.userName}
              </Texto>
              {' · '}
              {auditText(a)}
            </Texto>
            <Texto v="legenda" cor="inkSoft">
              {formatDateTime(a.createdAt)}
            </Texto>
          </Card>
        ))
      )}
      <Botao titulo="Ver registro completo" variante="fantasma" cheio onPress={() => router.push(rota('/auditoria'))} />
    </View>
  );
}
