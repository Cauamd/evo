import { passwordStrength, signupSchema } from '@evo/core';
import { AuthError, useAuth } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { Pressable, Text, View, type TextInputProps } from 'react-native';

import { Aviso, Botao, Campo, LinkTexto } from '@/ui/primitives';
import { TelaAuth } from '@/ui/TelaAuth';
import type { SignupValues } from '@evo/core';

export default function Cadastro() {
  const { signUp } = useAuth();
  const [erroGeral, setErroGeral] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', business: '', email: '', phone: '', password: '', terms: false },
  });
  const forca = passwordStrength(useWatch({ control, name: 'password' }) ?? '');
  const aceitou = useWatch({ control, name: 'terms' });

  const enviar = handleSubmit(async (v) => {
    setErroGeral('');
    try {
      const entrou = await signUp(
        { name: v.name.trim(), business: v.business.trim(), email: v.email, phone: v.phone, password: v.password },
        Linking.createURL('/entrar'),
      );
      // Sem sessão: a conta existe, mas precisa confirmar o e-mail antes do primeiro acesso.
      if (!entrou) setConfirmar(v.email.trim().toLowerCase());
    } catch (e) {
      setErroGeral(e instanceof AuthError ? e.message : 'Não deu para criar a conta agora. Tente de novo em instantes.');
    }
  });

  return (
    <TelaAuth titulo="Crie sua conta." subtitulo="Comece a organizar seu negócio.">
      <CampoForm control={control} nome="name" rotulo="Seu nome" erro={errors.name?.message} autoComplete="name" placeholder="Maria Souza" />
      <CampoForm control={control} nome="business" rotulo="Nome do seu negócio" erro={errors.business?.message} placeholder="Loja da Maria" />
      <CampoForm control={control} nome="email" rotulo="E-mail" erro={errors.email?.message} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="voce@email.com" />
      <CampoForm control={control} nome="phone" rotulo="Telefone (WhatsApp)" erro={errors.phone?.message} keyboardType="phone-pad" autoComplete="tel" placeholder="(14) 99112-1573" />
      <CampoForm control={control} nome="password" rotulo="Senha" erro={errors.password?.message} secureTextEntry autoComplete="new-password" placeholder="Pelo menos 8 caracteres" />
      <Text className="-mt-2 text-[13px] text-lav-suave">Força da senha: {forca.label}</Text>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: aceitou }}
        onPress={() => setValue('terms', !aceitou, { shouldValidate: true })}
        className="min-h-touch flex-row items-center gap-3">
        <View className={`h-6 w-6 items-center justify-center rounded-tag border ${aceitou ? 'border-coral bg-coral' : 'border-border-strong'}`}>
          {aceitou ? <Text className="font-bold text-ink">✓</Text> : null}
        </View>
        <Text className="flex-1 text-[14px] leading-5 text-lav-suave">Li e aceito os Termos de Uso e a Política de Privacidade.</Text>
      </Pressable>
      {errors.terms?.message ? <Text className="-mt-2 text-[13px] text-erro">{errors.terms.message}</Text> : null}

      {confirmar ? <Aviso tom="sucesso" texto={`Conta criada. Enviamos um link para ${confirmar}. Abra a mensagem, confirme o e-mail e depois entre.`} /> : null}
      {erroGeral ? <Aviso tom="erro" texto={erroGeral} /> : null}
      <Botao titulo="Criar minha conta" onPress={enviar} carregando={isSubmitting} />
      <View className="items-center">
        <Link href="/entrar" asChild>
          <LinkTexto texto="Já tem conta? Entrar" onPress={() => {}} />
        </Link>
      </View>
    </TelaAuth>
  );
}

type NomeTexto = 'name' | 'business' | 'email' | 'phone' | 'password';

function CampoForm({
  control,
  nome,
  rotulo,
  erro,
  ...props
}: TextInputProps & { control: Control<SignupValues>; nome: NomeTexto; rotulo: string; erro: string | undefined }) {
  return (
    <Controller
      control={control}
      name={nome}
      render={({ field }) => <Campo rotulo={rotulo} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} erro={erro} {...props} />}
    />
  );
}
