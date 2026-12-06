import { newCompanySchema, SEGMENTS, type NewCompanyValues } from '@evo/core';
import { AuthError, useCompany, usePendingInvites } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Text, View } from 'react-native';

import { Aviso, Botao, Campo, LinkTexto, Pilula, Secao } from '@/ui/primitives';
import { TelaAuth } from '@/ui/TelaAuth';

/** Primeiro acesso: aceitar um convite ou criar a empresa. Também serve para criar outra empresa. */
export default function Empresa() {
  const router = useRouter();
  const { createCompany, acceptInvite, companies } = useCompany();
  const convites = usePendingInvites();
  const [erroGeral, setErroGeral] = useState('');
  const [aceitando, setAceitando] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<NewCompanyValues>({
    resolver: zodResolver(newCompanySchema),
    defaultValues: { name: '', document: '', segment: '' },
  });

  const criar = handleSubmit(async (v) => {
    setErroGeral('');
    try {
      await createCompany({ name: v.name.trim(), document: v.document, segment: v.segment || undefined });
      router.replace('/');
    } catch (e) {
      setErroGeral(e instanceof AuthError ? e.message : 'Não deu para criar a empresa agora. Tente de novo em instantes.');
    }
  });

  const aceitar = async (id: string) => {
    setAceitando(id);
    setErroGeral('');
    try {
      await acceptInvite(id);
      router.replace('/');
    } catch (e) {
      setErroGeral(e instanceof AuthError ? e.message : 'Não deu para aceitar agora. Tente de novo em instantes.');
      setAceitando(null);
    }
  };

  const pendentes = convites.data ?? [];

  return (
    <TelaAuth titulo="Sua empresa." subtitulo="Crie a sua ou entre numa que te convidou.">
      {pendentes.length > 0 ? (
        <Secao titulo="Você foi convidado">
          {pendentes.map((c) => (
            <View key={c.id} className="gap-3 rounded-ctl border border-info/30 bg-info/10 p-3.5">
              <Text className="text-[16px] font-semibold text-lav-clara">{c.companyName}</Text>
              <Botao titulo="Entrar nesta empresa" onPress={() => void aceitar(c.id)} carregando={aceitando === c.id} />
            </View>
          ))}
        </Secao>
      ) : null}

      <Secao titulo={pendentes.length > 0 ? 'Ou crie uma empresa sua' : 'Criar empresa'}>
        <Controller
          control={control}
          name="name"
          render={({ field }) => <Campo rotulo="Nome da empresa" value={field.value} onChangeText={field.onChange} placeholder="Loja da Maria" erro={errors.name?.message} />}
        />
        <Controller
          control={control}
          name="document"
          render={({ field }) => (
            <Campo rotulo="CPF ou CNPJ (opcional)" value={field.value} onChangeText={field.onChange} keyboardType="number-pad" placeholder="Só números" erro={errors.document?.message} />
          )}
        />
        <Controller
          control={control}
          name="segment"
          render={({ field }) => (
            <View className="gap-1.5">
              <Text className="text-[14px] font-medium text-lav-suave">Tipo de negócio</Text>
              <View className="flex-row flex-wrap gap-2">
                {SEGMENTS.map((s) => (
                  <Pilula key={s.value} texto={s.label} ativo={field.value === s.value} onPress={() => field.onChange(field.value === s.value ? '' : s.value)} />
                ))}
              </View>
            </View>
          )}
        />
        {erroGeral ? <Aviso tom="erro" texto={erroGeral} /> : null}
        <Botao titulo="Criar empresa" onPress={criar} carregando={isSubmitting} />
      </Secao>

      {companies.length > 0 ? (
        <View className="items-center">
          <Link href="/" asChild>
            <LinkTexto texto="Voltar ao início" onPress={() => {}} />
          </Link>
        </View>
      ) : null}
    </TelaAuth>
  );
}
