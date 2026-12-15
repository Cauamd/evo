import { newCompanySchema, SEGMENTS, type NewCompanyValues } from '@evo/core';
import { AuthError, useCompany, usePendingInvites } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { LinkEntrada, TelaEntrada } from '@/ui/casca/TelaEntrada';
import { Aviso, Botao, Campo, Chip, Texto } from '@/ui/evo';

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
  } = useForm<NewCompanyValues>({ resolver: zodResolver(newCompanySchema), defaultValues: { name: '', document: '', segment: '' } });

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
    <TelaEntrada titulo="Sua empresa." sub="Crie a sua ou entre numa que te convidou.">
      {pendentes.length > 0 ? (
        <View className="gap-3">
          <Texto v="tag" cor="lavSuave" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
            Você foi convidado
          </Texto>
          {pendentes.map((c) => (
            <View key={c.id} className="gap-3 rounded-card border border-line bg-surface-1 p-4">
              <Texto v="h4" cor="lavClara">
                {c.companyName}
              </Texto>
              <Botao titulo="Entrar nesta empresa" cheio onPress={() => void aceitar(c.id)} carregando={aceitando === c.id} />
            </View>
          ))}
        </View>
      ) : null}

      <Texto v="tag" cor="lavSuave" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
        {pendentes.length > 0 ? 'Ou crie uma empresa sua' : 'Criar empresa'}
      </Texto>
      <Controller control={control} name="name" render={({ field }) => <Campo ref={field.ref} tom="escuro" rotulo="Nome da empresa" value={field.value} onChangeText={field.onChange} placeholder="Loja da Maria" erro={errors.name?.message} />} />
      <Controller control={control} name="document" render={({ field }) => <Campo ref={field.ref} tom="escuro" rotulo="CPF ou CNPJ (opcional)" value={field.value} onChangeText={field.onChange} keyboardType="number-pad" placeholder="Só números" erro={errors.document?.message} />} />
      <Controller
        control={control}
        name="segment"
        render={({ field }) => (
          <View className="gap-2">
            <Texto v="corpo" peso={500} cor="lavClara" style={{ fontSize: 14, lineHeight: 20 }}>
              Tipo de negócio
            </Texto>
            <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
              {SEGMENTS.map((s) => (
                <Chip key={s.value} rotulo={s.label} ativo={field.value === s.value} onPress={() => field.onChange(field.value === s.value ? '' : s.value)} />
              ))}
            </View>
          </View>
        )}
      />
      {erroGeral ? <Aviso tom="erro" texto={erroGeral} /> : null}
      <Botao titulo="Criar empresa" cheio tamanho="lg" onPress={criar} carregando={isSubmitting} />
      {companies.length > 0 ? (
        <View className="items-center">
          <LinkEntrada texto="Voltar ao início" onPress={() => router.replace('/')} />
        </View>
      ) : null}
    </TelaEntrada>
  );
}
