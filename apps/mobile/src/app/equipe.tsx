import { inviteStaffSchema, PROFILE_LABEL, ROLE_LABEL, type InviteStaffValues } from '@evo/core';
import { AuthError, useCancelInvite, useCompany, useInviteStaff, useRemoveMember, useSetMemberBlocked, useTeam, type TeamMember } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { AcessoFuncionario } from '@/ui/equipe/AcessoFuncionario';
import { Aviso, Avatar, Botao, Campo, Card, Confirmar, Selo, Texto } from '@/ui/evo';

function Titulo({ children }: { children: string }) {
  return (
    <Texto v="tag" cor="inkSoft" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
      {children}
    </Texto>
  );
}

/** Só o dono: convida por e-mail, define o acesso de cada um (ADR 0030), bloqueia e remove. */
export default function Equipe() {
  const { active } = useCompany();
  const dono = active?.role === 'owner';
  const companyId = dono ? active.id : null;
  const equipe = useTeam(companyId);
  const convidar = useInviteStaff(companyId);
  const cancelar = useCancelInvite(companyId);
  const remover = useRemoveMember(companyId);
  const bloquear = useSetMemberBlocked(companyId);
  const [editando, setEditando] = useState<TeamMember | null>(null);
  const [erroGeral, setErroGeral] = useState('');
  const [aviso, setAviso] = useState('');
  const [saindo, setSaindo] = useState<{ userId: string; rotulo: string } | null>(null);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteStaffValues>({ resolver: zodResolver(inviteStaffSchema), defaultValues: { email: '' } });

  const enviar = handleSubmit(async (v) => {
    setErroGeral('');
    setAviso('');
    try {
      const r = await convidar.mutateAsync({ email: v.email.trim().toLowerCase(), redirectTo: Linking.createURL('/nova-senha') });
      reset();
      setAviso(
        r.emailSent
          ? 'Convite enviado por e-mail.'
          : r.existingAccount
            ? 'Convite criado. Essa pessoa já tem conta e vê o convite ao entrar.'
            : 'Convite criado, mas o e-mail não saiu. Avise a pessoa para entrar no Evo.',
      );
    } catch (e) {
      setErroGeral(e instanceof AuthError ? e.message : 'Não deu para convidar agora. Tente de novo em instantes.');
    }
  });

  return (
    <Page titulo="Usuários e convites" voltar>
      <View className="gap-6">
        <Texto v="corpo" cor="inkSoft">
          {active?.name}. Cada funcionário vê só o que o perfil dele libera.
        </Texto>
        {!dono ? <Aviso tom="erro" texto="Só o dono da empresa vê a equipe." /> : null}
        {dono ? (
          <>
            <View className="gap-3">
              <Titulo>Convidar funcionário</Titulo>
              <Controller
                control={control}
                name="email"
                render={({ field }) => <Campo ref={field.ref} rotulo="E-mail da pessoa" value={field.value} onChangeText={field.onChange} keyboardType="email-address" autoCapitalize="none" placeholder="pessoa@email.com" erro={errors.email?.message} />}
              />
              {aviso ? <Aviso tom="sucesso" texto={aviso} /> : null}
              {erroGeral ? <Aviso tom="erro" texto={erroGeral} /> : null}
              <Botao titulo="Enviar convite" cheio onPress={enviar} carregando={convidar.isPending} />
            </View>

            <View className="gap-3">
              <Titulo>Quem acessa</Titulo>
              {equipe.isError ? <Aviso tom="erro" texto="Não deu para carregar a equipe agora. Tente de novo em instantes." /> : null}
              {equipe.data?.members.map((m) => (
                <Card key={m.userId} className="gap-3">
                  <View className="flex-row items-center gap-3">
                    <Avatar nome={m.name || m.email} />
                    <View className="min-w-0 flex-1">
                      <Texto v="corpo" peso={500} numberOfLines={1}>
                        {m.name || m.email}
                      </Texto>
                      <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
                        {m.email} · {m.role === 'owner' ? ROLE_LABEL.owner : PROFILE_LABEL[m.profile]}
                      </Texto>
                    </View>
                    {m.blockedAt ? <Selo texto="Bloqueado" tom="erro" /> : null}
                  </View>
                  {m.role !== 'owner' ? (
                    <View className="flex-row flex-wrap gap-2">
                      <Botao titulo="Acesso" variante="secundario" onPress={() => setEditando(m)} />
                      <Botao
                        titulo={m.blockedAt ? 'Liberar' : 'Bloquear'}
                        variante="fantasma"
                        carregando={bloquear.isPending && bloquear.variables?.userId === m.userId}
                        onPress={() =>
                          bloquear.mutate(
                            { userId: m.userId, blocked: !m.blockedAt },
                            {
                              onSuccess: () => setAviso(m.blockedAt ? 'Acesso liberado.' : 'Acesso bloqueado. A pessoa não vê mais nada da empresa.'),
                              onError: () => setErroGeral('Não deu para mudar o acesso agora. Tente de novo.'),
                            },
                          )
                        }
                      />
                      <Botao titulo="Remover" variante="fantasma" onPress={() => setSaindo({ userId: m.userId, rotulo: m.name || m.email })} />
                    </View>
                  ) : null}
                </Card>
              ))}
            </View>

            <View className="gap-3">
              <Titulo>Convites esperando resposta</Titulo>
              {equipe.data?.invites.length ? (
                equipe.data.invites.map((i) => (
                  <Card key={i.id} className="flex-row items-center gap-3">
                    <Texto v="corpo" style={{ flex: 1, fontSize: 15 }} numberOfLines={1}>
                      {i.email}
                    </Texto>
                    <Botao titulo="Cancelar" variante="fantasma" onPress={() => cancelar.mutate(i.id)} />
                  </Card>
                ))
              ) : (
                <Texto v="legenda" cor="inkSoft">
                  Nenhum convite pendente.
                </Texto>
              )}
            </View>
          </>
        ) : null}
      </View>
      {companyId ? <AcessoFuncionario companyId={companyId} membro={editando} aoFechar={() => setEditando(null)} /> : null}
      <Confirmar
        aberta={!!saindo}
        aoFechar={() => setSaindo(null)}
        titulo={`Remover ${saindo?.rotulo ?? ''}?`}
        texto="A pessoa deixa de acessar os dados da empresa e precisa ser convidada de novo para voltar."
        rotuloConfirmar="Remover da equipe"
        carregando={remover.isPending}
        onConfirmar={() => {
          if (saindo) remover.mutate(saindo.userId);
          setSaindo(null);
        }}
      />
    </Page>
  );
}
