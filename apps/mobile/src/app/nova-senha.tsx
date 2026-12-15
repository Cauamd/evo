import { newPasswordSchema, parseAuthLink, type NewPasswordValues } from '@evo/core';
import { AuthError, useAuth } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { LinkEntrada, TelaEntrada } from '@/ui/casca/TelaEntrada';
import { Aviso, Botao, Campo } from '@/ui/evo';

/** Destino do link do e-mail "Esqueci a senha": entra com os tokens do link e pede a senha nova. */
export default function NovaSenha() {
  const router = useRouter();
  const { session, setSessionFromLink, updatePassword } = useAuth();
  const url = Linking.useLinkingURL();
  const [linkFalhou, setLinkFalhou] = useState(false);
  const [erroGeral, setErroGeral] = useState('');
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<NewPasswordValues>({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: '', confirm: '' } });

  const link = useMemo(() => (url ? parseAuthLink(url) : null), [url]);
  const erroLink = linkFalhou || !!link?.error ? 'Esse link venceu ou já foi usado. Peça um novo em “Esqueci a senha”.' : '';

  useEffect(() => {
    if (!link?.accessToken || !link.refreshToken) return;
    setSessionFromLink(link.accessToken, link.refreshToken).catch(() => setLinkFalhou(true));
  }, [link, setSessionFromLink]);

  const enviar = handleSubmit(async (v) => {
    setErroGeral('');
    try {
      await updatePassword(v.password);
      router.replace('/');
    } catch (e) {
      setErroGeral(e instanceof AuthError ? e.message : 'Não deu para salvar agora. Tente de novo em instantes.');
    }
  });

  if (!session) {
    return (
      <TelaEntrada titulo="Crie uma senha nova." sub="Abra o link que enviamos para o seu e-mail.">
        {erroLink ? <Aviso tom="erro" texto={erroLink} /> : null}
        <View className="items-center">
          <LinkEntrada texto="Pedir um link novo" onPress={() => router.push(rota('/recuperar'))} />
          <LinkEntrada texto="Voltar para o login" onPress={() => router.push(rota('/entrar'))} />
        </View>
      </TelaEntrada>
    );
  }

  return (
    <TelaEntrada titulo="Crie uma senha nova." sub="Só mais um passo para voltar.">
      <Controller control={control} name="password" render={({ field }) => <Campo ref={field.ref} tom="escuro" rotulo="Senha nova" value={field.value} onChangeText={field.onChange} secureTextEntry autoComplete="new-password" placeholder="Pelo menos 8 caracteres" erro={errors.password?.message} />} />
      <Controller control={control} name="confirm" render={({ field }) => <Campo ref={field.ref} tom="escuro" rotulo="Repita a senha" value={field.value} onChangeText={field.onChange} secureTextEntry autoComplete="new-password" placeholder="Digite de novo" erro={errors.confirm?.message} />} />
      {erroGeral ? <Aviso tom="erro" texto={erroGeral} /> : null}
      <Botao titulo="Salvar senha nova" cheio tamanho="lg" onPress={enviar} carregando={isSubmitting} />
    </TelaEntrada>
  );
}
