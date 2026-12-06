import { resetRequestSchema } from '@evo/core';
import { AuthError, useAuth } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import type { ResetRequestValues } from '@evo/core';
import { Aviso, Botao, Campo, LinkTexto } from '@/ui/primitives';
import { TelaAuth } from '@/ui/TelaAuth';

export default function Recuperar() {
  const { resetPassword } = useAuth();
  const [enviado, setEnviado] = useState('');
  const [erroGeral, setErroGeral] = useState('');
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetRequestValues>({ resolver: zodResolver(resetRequestSchema), defaultValues: { email: '' } });

  const enviar = handleSubmit(async (v) => {
    setErroGeral('');
    try {
      await resetPassword(v.email, Linking.createURL('/nova-senha'));
      setEnviado(v.email.trim().toLowerCase());
    } catch (e) {
      setErroGeral(e instanceof AuthError ? e.message : 'Não deu para enviar agora. Tente de novo em instantes.');
    }
  });

  return (
    <TelaAuth titulo="Esqueci a senha" subtitulo="Digite o e-mail da sua conta. Eu te mando um link para criar uma senha nova.">
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <Campo
            rotulo="E-mail"
            value={field.value}
            onChangeText={field.onChange}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            placeholder="voce@email.com"
            erro={errors.email?.message}
          />
        )}
      />
      {enviado ? <Aviso tom="sucesso" texto={`Confira seu e-mail. Se existir uma conta com ${enviado}, você vai receber um link para criar uma senha nova.`} /> : null}
      {erroGeral ? <Aviso tom="erro" texto={erroGeral} /> : null}
      <Botao titulo="Enviar link" onPress={enviar} carregando={isSubmitting} />
      <View className="items-center">
        <Link href="/entrar" asChild>
          <LinkTexto texto="Voltar para o login" onPress={() => {}} />
        </Link>
      </View>
    </TelaAuth>
  );
}
