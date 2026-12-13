import { passwordStrength, signupSchema, type SignupValues } from '@evo/core';
import { AuthError, useAuth } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { Pressable, View, type TextInputProps } from 'react-native';

import { rota } from '@/lib/ir';
import { webBase } from '@/lib/web-url';
import { LinkEntrada, TelaEntrada } from '@/ui/casca/TelaEntrada';
import { Aviso, Botao, Campo, Icone, Texto } from '@/ui/evo';

type NomeTexto = 'name' | 'business' | 'email' | 'phone' | 'password';

function CampoForm({ control, nome, rotulo, erro, ...props }: TextInputProps & { control: Control<SignupValues>; nome: NomeTexto; rotulo: string; erro: string | undefined }) {
  return <Controller control={control} name={nome} render={({ field }) => <Campo ref={field.ref} tom="escuro" rotulo={rotulo} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} erro={erro} {...props} />} />;
}

export default function Cadastro() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [erroGeral, setErroGeral] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({ resolver: zodResolver(signupSchema), defaultValues: { name: '', business: '', email: '', phone: '', password: '', terms: false } });
  const forca = passwordStrength(useWatch({ control, name: 'password' }) ?? '');
  const aceitou = useWatch({ control, name: 'terms' });

  const enviar = handleSubmit(async (v) => {
    setErroGeral('');
    try {
      const entrou = await signUp({ name: v.name.trim(), business: v.business.trim(), email: v.email, phone: v.phone, password: v.password }, Linking.createURL('/entrar'));
      // Sem sessão: a conta existe, mas precisa confirmar o e-mail antes do primeiro acesso.
      if (!entrou) setConfirmar(v.email.trim().toLowerCase());
    } catch (e) {
      setErroGeral(e instanceof AuthError ? e.message : 'Não deu para criar a conta agora. Tente de novo em instantes.');
    }
  });

  return (
    <TelaEntrada titulo="Crie sua conta." sub="Comece a organizar seu negócio.">
      <CampoForm control={control} nome="name" rotulo="Seu nome" erro={errors.name?.message} autoComplete="name" placeholder="Maria Souza" />
      <CampoForm control={control} nome="business" rotulo="Nome do seu negócio" erro={errors.business?.message} placeholder="Loja da Maria" />
      <CampoForm control={control} nome="email" rotulo="E-mail" erro={errors.email?.message} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="voce@email.com" />
      <CampoForm control={control} nome="phone" rotulo="Telefone (WhatsApp)" erro={errors.phone?.message} keyboardType="phone-pad" autoComplete="tel" placeholder="(14) 99112-1573" />
      <CampoForm control={control} nome="password" rotulo="Senha" erro={errors.password?.message} secureTextEntry autoComplete="new-password" placeholder="Pelo menos 8 caracteres" />
      <Texto v="legenda" cor="lavSuave" style={{ marginTop: -8 }}>
        Força da senha: {forca.label}
      </Texto>

      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: aceitou }} onPress={() => setValue('terms', !aceitou, { shouldValidate: true })} className="min-h-12 flex-row items-center gap-3">
        <View className={`h-7 w-7 items-center justify-center rounded-lg border ${aceitou ? 'border-coral bg-coral' : 'border-line'}`}>{aceitou ? <Icone icone={Check} tamanho={18} cor="ink" /> : null}</View>
        <Texto v="legenda" cor="lavSuave" style={{ flex: 1 }}>
          Li e aceito os Termos de Uso e a Política de Privacidade.
        </Texto>
      </Pressable>
      {webBase() ? (
        <View className="-mt-2 flex-row flex-wrap">
          <LinkEntrada texto="Ler os Termos de Uso" onPress={() => void Linking.openURL(`${webBase()}/termos`)} />
          <LinkEntrada texto="Ler a Política de Privacidade" onPress={() => void Linking.openURL(`${webBase()}/privacidade`)} />
        </View>
      ) : null}
      {errors.terms?.message ? (
        <Texto v="legenda" cor="erro" style={{ marginTop: -8 }}>
          {errors.terms.message}
        </Texto>
      ) : null}

      {confirmar ? <Aviso tom="sucesso" texto={`Conta criada. Enviamos um link para ${confirmar}. Abra a mensagem, confirme o e-mail e depois entre.`} /> : null}
      {erroGeral ? <Aviso tom="erro" texto={erroGeral} /> : null}
      <Botao titulo="Criar minha conta" cheio tamanho="lg" onPress={enviar} carregando={isSubmitting} />
      <View className="items-center">
        <LinkEntrada texto="Já tem conta? Entrar" onPress={() => router.push(rota('/entrar'))} />
      </View>
    </TelaEntrada>
  );
}
