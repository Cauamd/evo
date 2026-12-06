import { inviteStaffSchema, ROLE_LABEL, type InviteStaffValues } from '@evo/core';
import { AuthError, useCancelInvite, useCompany, useInviteStaff, useRemoveMember, useTeam } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Aviso, Botao, Campo, LinkTexto, Secao } from '@/ui/primitives';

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

  const confirmarRemocao = (userId: string, rotulo: string) =>
    Alert.alert(`Remover ${rotulo}?`, 'Ela deixa de acessar os dados da empresa. A pessoa precisa ser convidada de novo para voltar.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => remover.mutate(userId) },
    ]);

  return (
    <SafeAreaView className="flex-1 bg-base">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-6 px-6 py-8">
        <View className="gap-1">
          <Text accessibilityRole="header" className="text-[28px] font-bold text-lav-clara">
            Equipe
          </Text>
          <Text className="text-[16px] text-lav-suave">{active?.name}. Funcionários vendem e cadastram; só você vê custos e cancela vendas.</Text>
        </View>

        {!dono ? <Aviso tom="erro" texto="Só o dono da empresa vê a equipe." /> : null}

        {dono ? (
          <>
            <Secao titulo="Convidar funcionário">
              <Controller
                control={control}
                name="email"
                render={({ field }) => (
                  <Campo rotulo="E-mail da pessoa" value={field.value} onChangeText={field.onChange} keyboardType="email-address" autoCapitalize="none" placeholder="pessoa@email.com" erro={errors.email?.message} />
                )}
              />
              {aviso ? <Aviso tom="sucesso" texto={aviso} /> : null}
              {erroGeral ? <Aviso tom="erro" texto={erroGeral} /> : null}
              <Botao titulo="Enviar convite" onPress={enviar} carregando={convidar.isPending} />
            </Secao>

            <Secao titulo="Quem acessa">
              {equipe.isError ? <Aviso tom="erro" texto="Não deu para carregar a equipe agora. Tente de novo em instantes." /> : null}
              {equipe.data?.members.map((m) => (
                <View key={m.userId} className="min-h-touch flex-row items-center gap-3 border-b border-border-strong/50 py-2">
                  <View className="flex-1">
                    <Text className="text-[16px] text-lav-clara">{m.name || m.email}</Text>
                    <Text className="text-[13px] text-lav-suave">
                      {m.email} · {ROLE_LABEL[m.role]}
                    </Text>
                  </View>
                  {m.role !== 'owner' ? <LinkTexto texto="Remover" onPress={() => confirmarRemocao(m.userId, m.name || m.email)} /> : null}
                </View>
              ))}
            </Secao>

            <Secao titulo="Convites esperando resposta">
              {equipe.data?.invites.length ? (
                equipe.data.invites.map((i) => (
                  <View key={i.id} className="min-h-touch flex-row items-center gap-3 border-b border-border-strong/50 py-2">
                    <Text className="flex-1 text-[15px] text-lav-clara">{i.email}</Text>
                    <LinkTexto texto="Cancelar" onPress={() => cancelar.mutate(i.id)} />
                  </View>
                ))
              ) : (
                <Text className="text-[15px] text-lav-suave">Nenhum convite pendente.</Text>
              )}
            </Secao>
          </>
        ) : null}

        <Link href="/" asChild>
          <LinkTexto texto="Voltar ao início" onPress={() => {}} />
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}
