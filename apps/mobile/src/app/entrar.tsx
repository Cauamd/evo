import { loginSchema } from '@evo/core';
import { AuthError, useAuth } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';

import { Aviso, Botao, Campo, LinkTexto } from '@/ui/primitives';
import { TelaAuth } from '@/ui/TelaAuth';

const schema = loginSchema.omit({ remember: true });
type Valores = z.input<typeof schema>;

export default function Entrar() {
  const { signIn } = useAuth();
  const [erroGeral, setErroGeral] = useState('');
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Valores>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  const enviar = handleSubmit(async (v) => {
    setErroGeral('');
    try {
      await signIn(v.email, v.password);
    } catch (e) {
      setErroGeral(e instanceof AuthError ? e.message : 'Não deu para entrar agora. Tente de novo em instantes.');
    }
  });

  return (
    <TelaAuth titulo="Bem-vindo de volta." subtitulo="Entre para ver suas vendas.">
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <Campo
            rotulo="E-mail"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            placeholder="voce@email.com"
            erro={errors.email?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <Campo
            rotulo="Senha"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            secureTextEntry
            autoComplete="current-password"
            placeholder="Sua senha"
            erro={errors.password?.message}
          />
        )}
      />
      {erroGeral ? <Aviso tom="erro" texto={erroGeral} /> : null}
      <Botao titulo="Entrar" onPress={enviar} carregando={isSubmitting} />
      <View className="items-center">
        <Link href="/recuperar" asChild>
          <LinkTexto texto="Esqueci a senha" onPress={() => {}} />
        </Link>
        <Link href="/cadastro" asChild>
          <LinkTexto texto="Ainda não tem conta? Criar conta" onPress={() => {}} />
        </Link>
      </View>
    </TelaAuth>
  );
}
