import { FUNNEL_STAGES, customerSchema, duplicateText, emptyCustomer, formatDate, isoFromBR, maskCep, maskDocument, mascararData, mascararTelefone, normalizeTags, type CustomerValues } from '@evo/core';
import { useCustomer, useDuplicateCustomers, useModules, useSaveCustomer } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { recado } from '@/lib/recado';
import { useDescartar } from '@/lib/descartar';
import { voltar } from '@/lib/voltar';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Campo, Chip, Skeleton, Texto } from '@/ui/evo';

type CampoTexto = Exclude<keyof CustomerValues, 'stage' | 'tags'>;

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
  // Aniversário digitado como dd/mm/aaaa; o formulário guarda aaaa-mm-dd quando a data está completa.
  const [aniversarioTexto, setAniversarioTexto] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    setFocus,
    formState: { errors, isDirty },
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

  // Voltar com algo digitado pergunta antes de descartar (D10).
  const liberar = useDescartar(isDirty || tagsTexto !== null);
  // Ordem do "próximo" do teclado; o último envia.
  const ordem: CampoTexto[] = curto ? ['name', 'phone'] : ['name', 'phone', 'email', 'document', 'birthday', 'cep', 'street', 'number', 'district', 'city', 'state', 'notes'];
  const aoInvalido = () => setErro('Confira os campos marcados em vermelho.');

  const enviar = async (v: CustomerValues) => {
    setErro(null);
    try {
      const tags = curto ? undefined : normalizeTags((tagsTexto ?? (c?.tags ?? []).join(', ')).split(','));
      const novo = await salvar.mutateAsync({ id, values: { ...v, tags } });
      if (curto) recado.deixarCliente({ id: novo.id, name: novo.name });
      liberar();
      voltar(router, curto ? '/vendas/nova' : '/clientes');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para salvar.');
    }
  };

  /** "Próximo" leva ao campo seguinte; no último, "concluir" envia. Anotações (várias linhas) usam o Enter normal. */
  const teclado = (name: CampoTexto): Partial<React.ComponentProps<typeof Campo>> => {
    if (name === 'notes') return {};
    const proximo = ordem[ordem.indexOf(name) + 1];
    return proximo
      ? { returnKeyType: 'next', submitBehavior: 'submit', onSubmitEditing: () => setFocus(proximo) }
      : { returnKeyType: 'done', onSubmitEditing: () => void handleSubmit(enviar, aoInvalido)() };
  };

  const campo = (name: CampoTexto, rotulo: string, extra: Partial<React.ComponentProps<typeof Campo>> = {}, mascara?: (t: string) => string) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Campo ref={field.ref}
          rotulo={rotulo}
          value={field.value}
          onChangeText={(t) => {
            const v = mascara ? mascara(t) : t;
            field.onChange(v);
            if (name === 'cep') void buscarCep(v);
          }}
          erro={errors[name]?.message}
          {...teclado(name)}
          {...extra}
        />
      )}
    />
  );

  if (id && isLoading)
    return (
      <Page titulo="Editar cliente" voltar semIcones>
        <Skeleton className="h-48 rounded-card" />
      </Page>
    );

  return (
    <Page
      titulo={c ? 'Editar cliente' : 'Novo cliente'}
      voltar
      semIcones
      rodape={
        <View className="gap-2 pb-3">
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          {/* Erro de validação: o foco vai para o primeiro campo errado e o aviso fica sempre à vista aqui no rodapé. */}
          <Botao titulo={c ? 'Salvar' : 'Cadastrar cliente'} cheio tamanho="lg" onPress={handleSubmit(enviar, aoInvalido)} carregando={salvar.isPending} />
        </View>
      }>
      <View className="gap-4">
        {curto ? (
          <Texto v="corpo" cor="inkSoft">
            Nome e telefone bastam. O resto você completa depois.
          </Texto>
        ) : null}
        {campo('name', 'Nome', { autoFocus: !c, autoCapitalize: 'words' })}
        {campo('phone', 'Telefone (WhatsApp)', { keyboardType: 'phone-pad', placeholder: '(14) 99112-1573' }, mascararTelefone)}
        {repetidos.map((d) => (
          <Aviso key={d.customerId} tom="aviso" texto={`${duplicateText(d)} Se for outra pessoa, pode salvar.`} />
        ))}
        {!curto ? (
          <>
            {campo('email', 'E-mail (opcional)', { keyboardType: 'email-address', autoCapitalize: 'none' })}
            {campo('document', 'CPF ou CNPJ (opcional)', { keyboardType: 'number-pad' }, maskDocument)}
            <Controller
              control={control}
              name="birthday"
              render={({ field }) => (
                <Campo
                  rotulo="Aniversário (opcional)"
                  placeholder="21/05/1990"
                  keyboardType="number-pad"
                  value={aniversarioTexto ?? formatDate(field.value)}
                  onChangeText={(t) => {
                    const m = mascararData(t);
                    setAniversarioTexto(m);
                    field.onChange(m === '' ? '' : (isoFromBR(m) ?? m));
                  }}
                  erro={errors.birthday?.message}
                />
              )}
            />
            <Campo rotulo="Tags (separe por vírgula, ex.: atacado, vip)" value={tagsTexto ?? (c?.tags ?? []).join(', ')} onChangeText={setTagsTexto} autoCapitalize="none" />
            {has('funnel') ? (
              <View className="gap-1.5">
                <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
                  Etapa no funil
                </Texto>
                <Controller
                  control={control}
                  name="stage"
                  render={({ field }) => (
                    <View className="flex-row flex-wrap gap-2">
                      {FUNNEL_STAGES.map((s) => (
                        <Chip key={s.value} rotulo={s.label} ativo={field.value === s.value} onPress={() => field.onChange(s.value)} />
                      ))}
                    </View>
                  )}
                />
              </View>
            ) : null}
            {campo('cep', cep === 'buscando' ? 'CEP (buscando…)' : 'CEP (opcional)', { keyboardType: 'number-pad' }, maskCep)}
            {cep === 'erro' ? (
              <Texto v="legenda" cor="erroInk">
                Não achei esse CEP. Preencha o endereço à mão.
              </Texto>
            ) : null}
            {campo('street', 'Endereço')}
            {campo('number', 'Número')}
            {campo('district', 'Bairro')}
            {campo('city', 'Cidade')}
            {campo('state', 'UF', { autoCapitalize: 'characters', maxLength: 2 })}
            {campo('notes', 'Anotações', { multiline: true, placeholder: 'Preferências, tamanhos, combinados…' })}
          </>
        ) : null}
      </View>
    </Page>
  );
}
