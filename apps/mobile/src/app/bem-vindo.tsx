import { BUSINESS_TYPES, PAINS, SALES_CHANNELS, TEAM_SIZES, businessProfileSchema, type BusinessProfileValues } from '@evo/core';
import { useBusinessProfile, useCompany, useSaveBusinessProfile } from '@evo/data';
import { useRouter } from 'expo-router';
import { Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { voltar } from '@/lib/voltar';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Campo, Chip, ErroTela, Skeleton, Texto, Vazio } from '@/ui/evo';

const TERMOS = [
  { value: 'auto', label: 'Cliente' },
  { value: 'paciente', label: 'Paciente' },
  { value: 'aluno', label: 'Aluno' },
] as const;

function Pergunta({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View className="gap-2" accessibilityRole="radiogroup" accessibilityLabel={titulo}>
      <Texto v="corpo" peso={500} accessibilityRole="header">
        {titulo}
      </Texto>
      <View className="flex-row flex-wrap gap-2">{children}</View>
    </View>
  );
}

/** Perfil do negócio (poucas perguntas, depois do cadastro). O mesmo da web, também dá para refazer depois. */
export default function BemVindo() {
  const { active } = useCompany();
  const { data, isLoading, isError, refetch } = useBusinessProfile();
  if (active?.role !== 'owner')
    return (
      <Page titulo="Seu negócio" voltar>
        <Vazio icone={Sparkles} titulo="Só o dono responde" texto="Peça ao dono da empresa para contar sobre o negócio." />
      </Page>
    );
  if (isError)
    return (
      <Page titulo="Seu negócio" voltar>
        <ErroTela texto="Não deu para carregar as perguntas." onTentar={() => void refetch()} />
      </Page>
    );
  if (isLoading || !data)
    return (
      <Page titulo="Seu negócio" voltar>
        <Skeleton className="h-48 rounded-card" />
      </Page>
    );
  return (
    <Perguntas
      inicial={{
        segment: (data.segment as BusinessProfileValues['segment'] | null) ?? 'commerce',
        segmentOther: data.segmentOther ?? '',
        salesChannels: data.salesChannels as BusinessProfileValues['salesChannels'],
        teamSize: (data.teamSize as BusinessProfileValues['teamSize'] | null) ?? 'solo',
        pains: data.pains as BusinessProfileValues['pains'],
        customerTerm: data.customerTerm,
      }}
    />
  );
}

function Perguntas({ inicial }: { inicial: BusinessProfileValues }) {
  const router = useRouter();
  const salvar = useSaveBusinessProfile();
  const [v, setV] = useState<BusinessProfileValues>(inicial);
  const [erro, setErro] = useState<string | null>(null);

  const alternar = <K extends 'salesChannels' | 'pains'>(k: K, id: BusinessProfileValues[K][number]) =>
    setV((x) => ({ ...x, [k]: (x[k] as string[]).includes(id) ? (x[k] as string[]).filter((i) => i !== id) : [...(x[k] as string[]), id] }) as BusinessProfileValues);

  const gravar = async () => {
    const r = businessProfileSchema.safeParse(v);
    if (!r.success) return setErro(r.error.issues[0]?.message ?? 'Confira as respostas.');
    setErro(null);
    try {
      await salvar.mutateAsync({ ...r.data });
      voltar(router, '/');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para salvar agora.');
    }
  };

  return (
    <Page
      titulo="Seu negócio"
      voltar
      semIcones
      rodape={
        <View className="gap-2 pb-3">
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          <Botao titulo="Salvar e continuar" cheio tamanho="lg" carregando={salvar.isPending} onPress={() => void gravar()} />
        </View>
      }>
      <View className="gap-6">
        <Texto v="corpo" cor="inkSoft">
          São poucas perguntas. Assim o Evo fala a sua língua e destaca o que mais importa.
        </Texto>
        <Pergunta titulo="Tipo de negócio">
          {BUSINESS_TYPES.map((b) => (
            <Chip key={b.value} rotulo={b.label} ativo={v.segment === b.value} onPress={() => setV({ ...v, segment: b.value })} />
          ))}
        </Pergunta>
        {v.segment === 'other' ? <Campo rotulo="Conte em poucas palavras" value={v.segmentOther} onChangeText={(t) => setV({ ...v, segmentOther: t })} /> : null}
        <Pergunta titulo="Como você vende?">
          {SALES_CHANNELS.map((c) => (
            <Chip key={c.value} rotulo={c.label} ativo={v.salesChannels.includes(c.value)} onPress={() => alternar('salesChannels', c.value)} />
          ))}
        </Pergunta>
        <Pergunta titulo="Tamanho do time">
          {TEAM_SIZES.map((t) => (
            <Chip key={t.value} rotulo={t.label} ativo={v.teamSize === t.value} onPress={() => setV({ ...v, teamSize: t.value })} />
          ))}
        </Pergunta>
        <Pergunta titulo="O que mais pesa hoje?">
          {PAINS.map((p) => (
            <Chip key={p.value} rotulo={p.label} ativo={v.pains.includes(p.value)} onPress={() => alternar('pains', p.value)} />
          ))}
        </Pergunta>
        <Pergunta titulo="Como chamar quem compra?">
          {TERMOS.map((t) => (
            <Chip key={t.value} rotulo={t.label} ativo={v.customerTerm === t.value} onPress={() => setV({ ...v, customerTerm: t.value })} />
          ))}
        </Pergunta>
      </View>
    </Page>
  );
}
