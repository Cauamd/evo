import { changePasswordSchema, mascararTelefone, profileSchema, type ChangePasswordValues } from '@evo/core';
import { useAuth, useFeature } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { Aviso, Botao, Campo, Card, Sheet, Texto } from '@/ui/evo';

const meta = (v: unknown) => (typeof v === 'string' ? v : '');

/** Meu perfil no app (F4 T13): nome, WhatsApp e senha. O e-mail muda pelo computador (confirmação por link). */
export function SecaoMeuPerfil() {
  const { user, updateProfile, changePassword } = useAuth();
  const nome = meta(user?.user_metadata?.name) || (user?.email ?? '').split('@')[0] || '';
  const fone = meta(user?.user_metadata?.phone);
  const [editando, setEditando] = useState(false);
  const [senha, setSenha] = useState(false);
  const [ok, setOk] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [n, setN] = useState(nome);
  const [f, setF] = useState(fone ? mascararTelefone(fone) : '');
  const [errosPerfil, setErrosPerfil] = useState<{ name?: string; phone?: string }>({});
  const [salvando, setSalvando] = useState(false);
  const form = useForm<ChangePasswordValues>({ resolver: zodResolver(changePasswordSchema), defaultValues: { current: '', password: '', confirm: '' } });

  async function salvarPerfil() {
    const r = profileSchema.safeParse({ name: n, email: user?.email ?? 'x@x.com', phone: f });
    if (!r.success) {
      const e: { name?: string; phone?: string } = {};
      for (const i of r.error.issues) if (i.path[0] === 'name' || i.path[0] === 'phone') e[i.path[0]] = i.message;
      return setErrosPerfil(e);
    }
    setSalvando(true);
    setErro(null);
    try {
      await updateProfile({ name: n, phone: f });
      setEditando(false);
      setOk('Dados salvos.');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu certo agora.');
    } finally {
      setSalvando(false);
    }
  }

  const trocarSenha = form.handleSubmit(async (v) => {
    setErro(null);
    try {
      await changePassword(v.current, v.password);
      form.reset();
      setSenha(false);
      setOk('Senha trocada.');
    } catch (e) {
      const m = e instanceof Error ? e.message : 'Não deu certo agora.';
      if (m === 'A senha atual não confere.') form.setError('current', { message: m });
      else setErro(m);
    }
  });

  return (
    <View className="gap-2">
      <Texto v="tag" cor="inkSoft" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
        Meu perfil
      </Texto>
      {ok ? <Aviso tom="sucesso" texto={ok} /> : null}
      <Card className="gap-1">
        <Texto v="h4">{nome}</Texto>
        {user?.email ? <Texto v="legenda" cor="inkSoft">{user.email}</Texto> : null}
        {fone ? <Texto v="legenda" cor="inkSoft">{mascararTelefone(fone)}</Texto> : null}
      </Card>
      <Botao
        titulo="Editar meus dados"
        variante="secundario"
        cheio
        onPress={() => {
          setN(nome);
          setF(fone ? mascararTelefone(fone) : '');
          setErrosPerfil({});
          setOk(null);
          setEditando(true);
        }}
      />
      <Botao titulo="Trocar senha" variante="fantasma" cheio onPress={() => (setOk(null), setErro(null), setSenha(true))} />

      <Sheet
        aberta={editando}
        aoFechar={() => setEditando(false)}
        titulo="Meus dados"
        descricao="Para trocar o e-mail, use o Evo no computador (chega um link de confirmação)."
        rodape={<Botao titulo="Salvar" cheio tamanho="lg" carregando={salvando} onPress={() => void salvarPerfil()} />}>
        <View className="gap-4">
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          <Campo rotulo="Seu nome" value={n} onChangeText={setN} autoComplete="name" erro={errosPerfil.name} />
          <Campo rotulo="WhatsApp (opcional)" value={f} onChangeText={(t) => setF(mascararTelefone(t))} keyboardType="phone-pad" autoComplete="tel" erro={errosPerfil.phone} />
        </View>
      </Sheet>

      <Sheet
        aberta={senha}
        aoFechar={() => (setSenha(false), form.reset())}
        titulo="Trocar senha"
        descricao="Os outros aparelhos continuam conectados."
        rodape={<Botao titulo="Trocar senha" cheio tamanho="lg" carregando={form.formState.isSubmitting} onPress={() => void trocarSenha()} />}>
        <View className="gap-4">
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          {(
            [
              ['current', 'Senha atual', 'current-password'],
              ['password', 'Senha nova (8 ou mais caracteres)', 'new-password'],
              ['confirm', 'Repita a senha nova', 'new-password'],
            ] as const
          ).map(([k, rotulo, auto]) => (
            <Controller
              key={k}
              control={form.control}
              name={k}
              render={({ field, fieldState }) => (
                <Campo rotulo={rotulo} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} secureTextEntry autoComplete={auto} autoCapitalize="none" erro={fieldState.error?.message} />
              )}
            />
          ))}
        </View>
      </Sheet>
    </View>
  );
}

/** Mesmos atalhos da web (Perfil e marca, Cobrança, Segurança, Meu site, Implantação, Suporte). */
export function SecaoAtalhos({ dono }: { dono: boolean }) {
  const router = useRouter();
  const cobranca = useFeature('cobranca');
  const historico = useFeature('backup-diario');
  const site = useFeature('landing-basica');
  const implantacao = useFeature('implantacao');
  const itens: { titulo: string; rota: string }[] = [
    ...(dono && cobranca ? [{ titulo: 'Cobranças e lembretes', rota: '/cobrancas' }] : []),
    ...(dono && historico ? [{ titulo: 'Histórico de alterações', rota: '/historico' }] : []),
    ...(site ? [{ titulo: 'Meu site', rota: '/site' }] : []),
    ...(dono && implantacao ? [{ titulo: 'Implantação', rota: '/implantacao' }] : []),
    { titulo: 'Suporte', rota: '/suporte' },
  ];
  return (
    <View className="gap-2">
      <Texto v="tag" cor="inkSoft" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
        Atalhos
      </Texto>
      {itens.map((i) => (
        <Botao key={i.rota} titulo={i.titulo} variante="fantasma" cheio onPress={() => router.push(rota(i.rota))} />
      ))}
    </View>
  );
}
