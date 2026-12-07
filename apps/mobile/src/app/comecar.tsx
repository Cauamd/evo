import { SEGMENTS, companyProfileSchema, maskDocument, mascararTelefone, type CompanyProfileValues } from '@evo/core';
import { useCompany, useCompanyProfile, useFinishOnboarding, useModules, useProducts, useSaveCompanyProfile } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { Aviso, Botao, Campo, Carregando, LinkTexto, Secao } from '@/ui/primitives';
import { Chip, Tela, Vazio } from '@/ui/kit';

type Texto = Exclude<keyof CompanyProfileValues, 'segment'>;
const PASSOS = ['Sua empresa', 'Módulos', 'Primeiros produtos'] as const;

/** Início guiado do dono (ADR 0009). A importação de planilha fica na web. */
export default function Comecar() {
  const router = useRouter();
  const { active } = useCompany();
  const { data: perfil, isLoading } = useCompanyProfile();
  const { has } = useModules();
  const produtos = useProducts();
  const salvar = useSaveCompanyProfile();
  const concluir = useFinishOnboarding();
  const [passo, setPasso] = useState(0);
  const [erro, setErro] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CompanyProfileValues>({
    resolver: zodResolver(companyProfileSchema),
    values: perfil
      ? {
          name: perfil.name,
          document: maskDocument(perfil.document ?? ''),
          segment: (perfil.segment ?? '') as CompanyProfileValues['segment'],
          phone: mascararTelefone(perfil.phone ?? ''),
          email: perfil.email ?? '',
        }
      : { name: '', document: '', segment: '', phone: '', email: '' },
  });

  if (active?.role !== 'owner')
    return (
      <Tela titulo="Começar">
        <Vazio titulo="Só o dono faz o início guiado" texto="Peça ao dono da empresa para configurar o Evo." />
      </Tela>
    );
  if (isLoading) return <Carregando />;

  const guardar = async (v: CompanyProfileValues) => {
    setErro(null);
    try {
      await salvar.mutateAsync({ name: v.name, document: v.document, segment: v.segment || null, phone: v.phone, email: v.email });
      setPasso(1);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para salvar.');
    }
  };

  const terminar = async (destino: '/' | '/vendas/nova') => {
    setErro(null);
    try {
      await concluir.mutateAsync();
      router.replace(destino);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para concluir.');
    }
  };

  const campo = (name: Texto, rotulo: string, extra: Partial<React.ComponentProps<typeof Campo>> = {}, mascara?: (t: string) => string) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Campo rotulo={rotulo} value={field.value} onChangeText={(t) => field.onChange(mascara ? mascara(t) : t)} erro={errors[name]?.message} {...extra} />
      )}
    />
  );

  const n = produtos.data?.length ?? 0;

  return (
    <Tela titulo="Começar" acao={<LinkTexto texto="Pular" onPress={() => void terminar('/')} />}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <ScrollView contentContainerClassName="gap-5 px-4 pb-12" keyboardShouldPersistTaps="handled">
          <Text className="text-[15px] text-lav-suave">
            Passo {passo + 1} de {PASSOS.length}: <Text className="font-semibold text-lav-clara">{PASSOS[passo]}</Text>
          </Text>
          {erro ? <Aviso tom="erro" texto={erro} /> : null}

          {passo === 0 ? (
            <>
              {campo('name', 'Nome da empresa', { autoComplete: 'organization' })}
              {campo('document', 'CPF ou CNPJ (opcional)', { keyboardType: 'number-pad' }, maskDocument)}
              <Secao titulo="Tipo de negócio">
                <Controller
                  control={control}
                  name="segment"
                  render={({ field }) => (
                    <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
                      {SEGMENTS.map((s) => (
                        <Chip key={s.value} texto={s.label} ativo={field.value === s.value} onPress={() => field.onChange(field.value === s.value ? '' : s.value)} />
                      ))}
                    </View>
                  )}
                />
              </Secao>
              {campo('phone', 'Telefone ou WhatsApp (opcional)', { keyboardType: 'phone-pad', autoComplete: 'tel' }, mascararTelefone)}
              {campo('email', 'E-mail (opcional)', { keyboardType: 'email-address', autoCapitalize: 'none', autoComplete: 'email' })}
              <Text className="text-[13px] text-lav-suave">O logo da empresa você envia pelo Evo no computador, em Configurações.</Text>
              <Botao titulo="Salvar e continuar" carregando={salvar.isPending} onPress={handleSubmit(guardar)} />
            </>
          ) : null}

          {passo === 1 ? (
            <>
              <Text className="text-[16px] leading-6 text-lav-clara">Escolha o que aparece no menu. Dá para mudar depois, e desligar não apaga nada.</Text>
              <Botao titulo="Escolher módulos" variante="secundario" onPress={() => router.push('/modulos')} />
              <Botao titulo="Continuar" onPress={() => setPasso(2)} />
              <LinkTexto texto="Voltar" onPress={() => setPasso(0)} />
            </>
          ) : null}

          {passo === 2 ? (
            <>
              <Text className="text-[16px] leading-6 text-lav-clara">
                {n ? `${n} ${n === 1 ? 'produto cadastrado' : 'produtos cadastrados'} até agora.` : 'Cadastre seus primeiros produtos para começar a vender.'}
              </Text>
              {has('products') ? <Botao titulo="Cadastrar um produto" variante="secundario" onPress={() => router.push('/produtos/form')} /> : null}
              <Text className="text-[13px] text-lav-suave">Tem uma planilha? Importe pelo Evo no computador, em Produtos › Importar planilha.</Text>
              {has('sales') ? <Botao titulo="Concluir e fazer a primeira venda" carregando={concluir.isPending} onPress={() => void terminar('/vendas/nova')} /> : null}
              <Botao titulo="Concluir" variante={has('sales') ? 'secundario' : 'primario'} carregando={concluir.isPending} onPress={() => void terminar('/')} />
              <LinkTexto texto="Voltar" onPress={() => setPasso(1)} />
            </>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Tela>
  );
}
