import { FUNNEL_STAGES, customerSchema, duplicateText, emptyCustomer, maskCep, maskDocument, mascararTelefone, normalizeTags, type CustomerValues } from '@evo/core';
import { useCustomer, useDuplicateCustomers, useModules, useSaveCustomer } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { recado } from '@/lib/recado';
import { voltar } from '@/lib/voltar';
import { Aviso, Botao, Campo, Carregando } from '@/ui/primitives';
import { Chip, Tela } from '@/ui/kit';

type Texto = Exclude<keyof CustomerValues, 'stage' | 'tags'>;

export default function FormCliente() {
  const { id, rapido } = useLocalSearchParams<{ id?: string; rapido?: string }>();
  const router = useRouter();
  const { has } = useModules();
  const { data: c, isLoading } = useCustomer(id ?? null);
  const salvar = useSaveCustomer();
  const [erro, setErro] = useState<string | null>(null);
  const [cep, setCep] = useState<'idle' | 'buscando' | 'erro'>('idle');
  const curto = rapido === '1';
  const [tagsTexto, setTagsTexto] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CustomerValues>({
    resolver: zodResolver(customerSchema),
    values: c
      ? {
          name: c.name,
          phone: mascararTelefone(c.phone ?? ''),
          email: c.email ?? '',
          document: maskDocument(c.document ?? ''),
          cep: maskCep(c.address.cep ?? ''),
          street: c.address.street ?? '',
          number: c.address.number ?? '',
          district: c.address.district ?? '',
          city: c.address.city ?? '',
          state: c.address.state ?? '',
          birthday: c.birthday ?? '',
          notes: c.notes ?? '',
          stage: c.stage,
          tags: c.tags,
        }
      : emptyCustomer,
  });

  const [telefone, documento] = useWatch({ control, name: ['phone', 'document'] });
  const { data: repetidos = [] } = useDuplicateCustomers(telefone ?? '', documento ?? '', id);

  if (id && isLoading) return <Carregando />;

  const buscarCep = async (v: string) => {
    const d = v.replace(/\D/g, '');
    if (d.length !== 8) return;
    setCep('buscando');
    try {
      const j = (await (await fetch(`https://viacep.com.br/ws/${d}/json/`)).json()) as { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
      if (j.erro) throw new Error('cep');
      setValue('street', j.logradouro ?? '');
      setValue('district', j.bairro ?? '');
      setValue('city', j.localidade ?? '');
      setValue('state', j.uf ?? '');
      setCep('idle');
    } catch {
      setCep('erro');
    }
  };

  const enviar = async (v: CustomerValues) => {
    setErro(null);
    try {
      const tags = curto ? undefined : normalizeTags((tagsTexto ?? (c?.tags ?? []).join(', ')).split(','));
      const novo = await salvar.mutateAsync({ id, values: { ...v, tags } });
      if (curto) recado.deixarCliente({ id: novo.id, name: novo.name });
      voltar(router, curto ? '/vendas/nova' : '/clientes');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para salvar.');
    }
  };

  const campo = (name: Texto, rotulo: string, extra: Partial<React.ComponentProps<typeof Campo>> = {}, mascara?: (t: string) => string) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Campo
          rotulo={rotulo}
          value={field.value}
          onChangeText={(t) => {
            const v = mascara ? mascara(t) : t;
            field.onChange(v);
            if (name === 'cep') void buscarCep(v);
          }}
          erro={errors[name]?.message}
          {...extra}
        />
      )}
    />
  );

  return (
    <Tela titulo={c ? 'Editar cliente' : 'Novo cliente'}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <ScrollView contentContainerClassName="gap-4 px-4 pb-12" keyboardShouldPersistTaps="handled">
          {curto ? <Text className="text-[15px] text-lav-suave">Nome e telefone bastam. O resto você completa depois.</Text> : null}
          {campo('name', 'Nome', { autoFocus: !c, autoCapitalize: 'words' })}
          {campo('phone', 'Telefone (WhatsApp)', { keyboardType: 'phone-pad', placeholder: '(14) 99112-1573' }, mascararTelefone)}
          {repetidos.map((d) => (
            <Aviso key={d.customerId} tom="erro" texto={`${duplicateText(d)} Se for outra pessoa, pode salvar.`} />
          ))}
          {!curto ? (
            <>
              {campo('email', 'E-mail (opcional)', { keyboardType: 'email-address', autoCapitalize: 'none' })}
              {campo('document', 'CPF ou CNPJ (opcional)', { keyboardType: 'number-pad' }, maskDocument)}
              {campo('birthday', 'Aniversário (AAAA-MM-DD, opcional)', { placeholder: '1990-05-21' })}
              <Campo rotulo="Tags (separe por vírgula, ex.: atacado, vip)" value={tagsTexto ?? (c?.tags ?? []).join(', ')} onChangeText={setTagsTexto} autoCapitalize="none" />
              {has('funnel') ? (
                <View className="gap-1.5">
                  <Text className="text-[14px] font-medium text-lav-suave">Etapa no funil</Text>
                  <Controller
                    control={control}
                    name="stage"
                    render={({ field }) => (
                      <View className="flex-row flex-wrap gap-2">
                        {FUNNEL_STAGES.map((s) => (
                          <Chip key={s.value} texto={s.label} ativo={field.value === s.value} onPress={() => field.onChange(s.value)} />
                        ))}
                      </View>
                    )}
                  />
                </View>
              ) : null}
              {campo('cep', cep === 'buscando' ? 'CEP (buscando…)' : 'CEP (opcional)', { keyboardType: 'number-pad' }, maskCep)}
              {cep === 'erro' ? <Text className="text-[13px] text-erro">Não achei esse CEP. Preencha o endereço à mão.</Text> : null}
              {campo('street', 'Endereço')}
              {campo('number', 'Número')}
              {campo('district', 'Bairro')}
              {campo('city', 'Cidade')}
              {campo('state', 'UF', { autoCapitalize: 'characters', maxLength: 2 })}
              {campo('notes', 'Anotações', { multiline: true, placeholder: 'Preferências, tamanhos, combinados…' })}
            </>
          ) : null}
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          <Botao titulo={c ? 'Salvar' : 'Cadastrar cliente'} onPress={handleSubmit(enviar)} carregando={salvar.isPending} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Tela>
  );
}
