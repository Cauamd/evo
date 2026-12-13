import { SEGMENTS, companyProfileSchema, maskDocument, mascararTelefone, type CompanyProfileValues } from '@evo/core';
import { useCompany, useCompanyProfile, useFinishOnboarding, useModules, useProducts, useSaveCompanyProfile } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Rocket } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Campo, Chip, Skeleton, Texto, Vazio } from '@/ui/evo';

type TextoCampo = Exclude<keyof CompanyProfileValues, 'segment'>;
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
      ? { name: perfil.name, document: maskDocument(perfil.document ?? ''), segment: (perfil.segment ?? '') as CompanyProfileValues['segment'], phone: mascararTelefone(perfil.phone ?? ''), email: perfil.email ?? '' }
      : { name: '', document: '', segment: '', phone: '', email: '' },
  });

  if (active?.role !== 'owner')
    return (
      <Page titulo="Começar" voltar>
        <Vazio icone={Rocket} titulo="Só o dono faz o início guiado" texto="Peça ao dono da empresa para configurar o Evo." />
      </Page>
    );
  if (isLoading)
    return (
      <Page titulo="Começar" voltar>
        <Skeleton className="h-48 rounded-card" />
      </Page>
    );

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

  const campo = (name: TextoCampo, rotulo: string, extra: Partial<React.ComponentProps<typeof Campo>> = {}, mascara?: (t: string) => string) => (
    <Controller control={control} name={name} render={({ field }) => <Campo ref={field.ref} rotulo={rotulo} value={field.value} onChangeText={(t) => field.onChange(mascara ? mascara(t) : t)} erro={errors[name]?.message} {...extra} />} />
  );

  const n = produtos.data?.length ?? 0;
  const rodape =
    passo === 0 ? (
      <Botao titulo="Salvar e continuar" cheio tamanho="lg" carregando={salvar.isPending} onPress={handleSubmit(guardar)} />
    ) : passo === 1 ? (
      <Botao titulo="Continuar" cheio tamanho="lg" onPress={() => setPasso(2)} />
    ) : has('sales') ? (
      <Botao titulo="Concluir e fazer a primeira venda" cheio tamanho="lg" carregando={concluir.isPending} onPress={() => void terminar('/vendas/nova')} />
    ) : (
      <Botao titulo="Concluir" cheio tamanho="lg" carregando={concluir.isPending} onPress={() => void terminar('/')} />
    );

  return (
    <Page titulo="Começar" sub={`· passo ${passo + 1} de ${PASSOS.length}`} voltar acoes={
        <View className="mr-2">
          <Botao titulo="Pular" variante="escuro" onPress={() => void terminar('/')} />
        </View>
      } semIcones rodape={rodape}>
      <View className="gap-4">
        <Texto v="h4">{PASSOS[passo]}</Texto>
        {erro ? <Aviso tom="erro" texto={erro} /> : null}

        {passo === 0 ? (
          <>
            {campo('name', 'Nome da empresa', { autoComplete: 'organization' })}
            {campo('document', 'CPF ou CNPJ (opcional)', { keyboardType: 'number-pad' }, maskDocument)}
            <View className="gap-2">
              <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
                Tipo de negócio
              </Texto>
              <Controller
                control={control}
                name="segment"
                render={({ field }) => (
                  <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
                    {SEGMENTS.map((s) => (
                      <Chip key={s.value} rotulo={s.label} ativo={field.value === s.value} onPress={() => field.onChange(field.value === s.value ? '' : s.value)} />
                    ))}
                  </View>
                )}
              />
            </View>
            {campo('phone', 'Telefone ou WhatsApp (opcional)', { keyboardType: 'phone-pad', autoComplete: 'tel' }, mascararTelefone)}
            {campo('email', 'E-mail (opcional)', { keyboardType: 'email-address', autoCapitalize: 'none', autoComplete: 'email' })}
            <Texto v="legenda" cor="inkSoft">
              O logo da empresa você envia pelo Evo no computador, em Configurações.
            </Texto>
          </>
        ) : null}

        {passo === 1 ? (
          <>
            <Texto v="corpo">Escolha o que aparece no menu. Dá para mudar depois, e desligar não apaga nada.</Texto>
            <Botao titulo="Escolher módulos" variante="secundario" cheio onPress={() => router.push('/modulos')} />
            <Botao titulo="Voltar" variante="fantasma" cheio onPress={() => setPasso(0)} />
          </>
        ) : null}

        {passo === 2 ? (
          <>
            <Texto v="corpo">{n ? `${n} ${n === 1 ? 'produto cadastrado' : 'produtos cadastrados'} até agora.` : 'Cadastre seus primeiros produtos para começar a vender.'}</Texto>
            {has('products') ? <Botao titulo="Cadastrar um produto" variante="secundario" cheio onPress={() => router.push('/produtos/form')} /> : null}
            <Texto v="legenda" cor="inkSoft">
              Tem uma planilha? Importe aqui mesmo, em Mais › Importar planilha, ou pelo Evo no computador.
            </Texto>
            {has('sales') ? <Botao titulo="Concluir sem vender agora" variante="fantasma" cheio carregando={concluir.isPending} onPress={() => void terminar('/')} /> : null}
            <Botao titulo="Voltar" variante="fantasma" cheio onPress={() => setPasso(1)} />
          </>
        ) : null}
      </View>
    </Page>
  );
}
