import { loginSchema } from '@evo/core';
import { AuthError, useAuth } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, View } from 'react-native';
import { z } from 'zod';

import { rota } from '@/lib/ir';
import { LinkEntrada, TelaEntrada } from '@/ui/casca/TelaEntrada';
import { Aviso, Botao, Campo, Icone } from '@/ui/evo';

const schema = loginSchema.omit({ remember: true });
type Valores = z.input<typeof schema>;

export default function Entrar() {
  const router = useRouter();
  const { signIn, sessionEnded } = useAuth();
  const [erroGeral, setErroGeral] = useState('');
  const [ver, setVer] = useState(false);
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
    <TelaEntrada titulo="Bem-vindo de volta." sub="Entre para ver suas vendas.">
      <Controller
        control={control}
        name="email"
        render={({ field }) => <Campo ref={field.ref} tom="escuro" rotulo="E-mail" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="voce@email.com" erro={errors.email?.message} />}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <Campo ref={field.ref}
            tom="escuro"
            rotulo="Senha"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            secureTextEntry={!ver}
            autoComplete="current-password"
            placeholder="Sua senha"
            erro={errors.password?.message}
            direita={
              <Pressable accessibilityRole="button" accessibilityLabel={ver ? 'Esconder a senha' : 'Mostrar a senha'} onPress={() => setVer(!ver)} className="h-11 w-11 items-center justify-center">
                <Icone icone={ver ? EyeOff : Eye} tamanho={20} cor="lavSuave" />
              </Pressable>
            }
          />
        )}
      />
      {sessionEnded && !erroGeral ? <Aviso tom="aviso" texto="Sua sessão terminou. Entre de novo." /> : null}
      {erroGeral ? <Aviso tom="erro" texto={erroGeral} /> : null}
      <Botao titulo="Entrar" cheio tamanho="lg" onPress={enviar} carregando={isSubmitting} />
      <View className="items-center">
        <LinkEntrada texto="Esqueci a senha" onPress={() => router.push(rota('/recuperar'))} />
        <LinkEntrada texto="Ainda não tem conta? Criar conta" onPress={() => router.push(rota('/cadastro'))} />
      </View>
    </TelaEntrada>
  );
}
