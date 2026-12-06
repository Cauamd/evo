import { newPasswordSchema, parseAuthLink } from '@evo/core';
import { AuthError, useAuth } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { Link, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import type { NewPasswordValues } from '@evo/core';
import { Aviso, Botao, Campo, LinkTexto } from '@/ui/primitives';
import { TelaAuth } from '@/ui/TelaAuth';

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
      <TelaAuth titulo="Crie uma senha nova." subtitulo="Abra o link que enviamos para o seu e-mail.">
        {erroLink ? <Aviso tom="erro" texto={erroLink} /> : null}
        <View className="items-center">
          <Link href="/recuperar" asChild>
            <LinkTexto texto="Pedir um link novo" onPress={() => {}} />
          </Link>
          <Link href="/entrar" asChild>
            <LinkTexto texto="Voltar para o login" onPress={() => {}} />
          </Link>
        </View>
      </TelaAuth>
    );
  }

  return (
    <TelaAuth titulo="Crie uma senha nova." subtitulo="Só mais um passo para voltar.">
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <Campo rotulo="Senha nova" value={field.value} onChangeText={field.onChange} secureTextEntry autoComplete="new-password" placeholder="Pelo menos 8 caracteres" erro={errors.password?.message} />
        )}
      />
      <Controller
        control={control}
        name="confirm"
        render={({ field }) => (
          <Campo rotulo="Repita a senha" value={field.value} onChangeText={field.onChange} secureTextEntry autoComplete="new-password" placeholder="Digite de novo" erro={errors.confirm?.message} />
        )}
      />
      {erroGeral ? <Aviso tom="erro" texto={erroGeral} /> : null}
      <Botao titulo="Salvar senha nova" onPress={enviar} carregando={isSubmitting} />
    </TelaAuth>
  );
}
