import { inviteStaffSchema, ROLE_LABEL, type InviteStaffValues } from '@evo/core';
import { AuthError, useCancelInvite, useCompany, useInviteStaff, useRemoveMember, useTeam } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { Aviso, Avatar, Botao, Campo, Card, Confirmar, Texto } from '@/ui/evo';

function Titulo({ children }: { children: string }) {
  return (
    <Texto v="tag" cor="inkSoft" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
      {children}
    </Texto>
  );
}

/** Só o dono: convida funcionário por e-mail e remove quem saiu. */
export default function Equipe() {
  const { active } = useCompany();
  const dono = active?.role === 'owner';
  const companyId = dono ? active.id : null;
  const equipe = useTeam(companyId);
  const convidar = useInviteStaff(companyId);
  const cancelar = useCancelInvite(companyId);
  const remover = useRemoveMember(companyId);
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
          {active?.name}. Funcionários vendem e cadastram; só você vê custos e cancela vendas.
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
                <Card key={m.userId} className="flex-row items-center gap-3">
                  <Avatar nome={m.name || m.email} />
                  <View className="min-w-0 flex-1">
                    <Texto v="corpo" peso={500} numberOfLines={1}>
                      {m.name || m.email}
                    </Texto>
                    <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
                      {m.email} · {ROLE_LABEL[m.role]}
                    </Texto>
                  </View>
                  {m.role !== 'owner' ? <Botao titulo="Remover" variante="fantasma" onPress={() => setSaindo({ userId: m.userId, rotulo: m.name || m.email })} /> : null}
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
