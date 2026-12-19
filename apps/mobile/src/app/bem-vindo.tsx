import { BUSINESS_TYPES, PAINS, PLAN_LABEL, SALES_CHANNELS, TEAM_SIZES, businessProfileSchema, profileShortcuts, vocabulary, type BusinessProfileValues } from '@evo/core';
import { useBusinessProfile, useCompany, useModules, useSaveBusinessProfile } from '@evo/data';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check, Store } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { FadeInRight, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { textoErro } from '@/lib/erro';
import { mudarGuia } from '@/lib/guia';
import { toque } from '@/lib/haptica';
import { planoIndicado } from '@/lib/vitrine';
import { voltar } from '@/lib/voltar';
import { Page } from '@/ui/casca/Page';
import { Botao, Campo, ErroTela, Icone, Skeleton, Texto, Vazio, avisar } from '@/ui/evo';

const TERMOS = [
  { value: 'auto', label: 'Cliente' },
  { value: 'paciente', label: 'Paciente' },
  { value: 'aluno', label: 'Aluno' },
] as const;

/** Sem resposta marcada de antemão: tipo e tamanho começam vazios na primeira vez. */
type Respostas = Omit<BusinessProfileValues, 'segment' | 'teamSize'> & Partial<Pick<BusinessProfileValues, 'segment' | 'teamSize'>>;

/** Perfil do negócio (poucas perguntas, depois do cadastro). O mesmo da web, também dá para refazer depois. */
export default function BemVindo() {
  const { active } = useCompany();
  const { data, isLoading, isError, refetch } = useBusinessProfile();
  if (active?.role !== 'owner')
    return (
      <Page titulo="Seu negócio" voltar>
        <Vazio icone={Store} titulo="Só o dono responde" texto="Peça ao dono da empresa para contar sobre o negócio." />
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
      primeira={!data.done}
      inicial={{
        segment: BUSINESS_TYPES.find((b) => b.value === data.segment)?.value,
        segmentOther: data.segmentOther ?? '',
        salesChannels: data.salesChannels as BusinessProfileValues['salesChannels'],
        teamSize: TEAM_SIZES.find((x) => x.value === data.teamSize)?.value,
        pains: data.pains as BusinessProfileValues['pains'],
        customerTerm: data.customerTerm,
      }}
    />
  );
}

const PASSOS: readonly { titulo: string; texto: string; campos: readonly (keyof BusinessProfileValues)[] }[] = [
  { titulo: 'Qual é o seu tipo de trabalho?', texto: 'O Evo usa as palavras do seu ramo.', campos: ['segment', 'segmentOther'] },
  { titulo: 'Como você vende?', texto: 'Marque todos que valem.', campos: ['salesChannels'] },
  { titulo: 'Quantas pessoas trabalham com você?', texto: 'Assim eu indico o plano do tamanho certo.', campos: ['teamSize'] },
  { titulo: 'O que mais te dá trabalho hoje?', texto: 'O painel destaca o que resolve isso primeiro.', campos: ['pains'] },
  { titulo: 'Pronto. Seu Evo ficou assim', texto: 'Dá para mudar depois em Configurações.', campos: [] },
];

function Opcao({ on, rotulo, onPress, varias }: { on: boolean; rotulo: string; onPress: () => void; varias?: boolean }) {
  return (
    <Pressable
      accessibilityRole={varias ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: on }}
      onPress={() => {
        toque();
        onPress();
      }}
      className={`min-h-14 flex-row items-center justify-between gap-3 rounded-[16px] border px-4 py-2 ${on ? 'border-lav-deco bg-surface-2' : 'border-line bg-surface-1'}`}>
      <Texto v="corpo" cor={on ? 'lavClara' : 'lavSuave'} style={{ flex: 1 }}>
        {rotulo}
      </Texto>
      <View className={`h-6 w-6 items-center justify-center rounded-full border ${on ? 'border-lav-deco bg-lav-deco' : 'border-line'}`}>{on ? <Icone icone={Check} tamanho={16} cor="ink" espessura={2.5} /> : null}</View>
    </Pressable>
  );
}

function Resumo({ titulo, destaque, children }: { titulo: string; destaque?: boolean; children: React.ReactNode }) {
  return (
    <View className={`gap-2 rounded-[20px] border p-4 ${destaque ? 'border-lav-deco bg-surface-2' : 'border-line bg-surface-1'}`}>
      <Texto v="tag" cor="lavSuave">
        {titulo}
      </Texto>
      {children}
    </View>
  );
}

/** Cinco passos em tela cheia: quatro perguntas e o resumo. Salva no perfil da empresa (o mesmo da web). */
function Perguntas({ inicial, primeira }: { inicial: Respostas; primeira: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const calmo = useReducedMotion();
  const salvar = useSaveBusinessProfile();
  const { modules } = useModules();
  const [v, setV] = useState<Respostas>(inicial);
  const [passo, setPasso] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const p = PASSOS[passo]!;
  const ultimo = passo === PASSOS.length - 1;

  const mudar = (x: Partial<Respostas>) => {
    setV((s) => ({ ...s, ...x }));
    setErro(null);
  };
  const alternar = (k: 'salesChannels' | 'pains', id: string) => {
    const atual = v[k] as string[];
    mudar({ [k]: atual.includes(id) ? atual.filter((i) => i !== id) : [...atual, id] });
  };
  const sair = () => {
    if (primeira) mudarGuia({ tourAberto: true });
    voltar(router, primeira ? '/' : '/configuracoes');
  };
  const seguir = () => {
    const r = businessProfileSchema.safeParse(v);
    const falta = r.success ? undefined : r.error.issues.find((i) => p.campos.includes(i.path[0] as keyof BusinessProfileValues));
    if (falta) return setErro(falta.message);
    setErro(null);
    setPasso(passo + 1);
  };
  const gravar = async () => {
    const r = businessProfileSchema.safeParse(v);
    if (!r.success) return setErro(r.error.issues[0]?.message ?? 'Confira as respostas.');
    try {
      await salvar.mutateAsync({ ...r.data });
      avisar(primeira ? 'Painel pronto' : 'Perfil atualizado', primeira ? { detalhe: 'Vou te mostrar onde fica cada coisa.' } : {});
      sair();
    } catch (e) {
      setErro(textoErro(e));
    }
  };

  const vocab = vocabulary(v.segment, v.customerTerm);
  const atalhos = profileShortcuts(v.pains, modules, vocab);
  const sugestao = planoIndicado({ pains: v.pains, salesChannels: v.salesChannels, teamSize: v.teamSize ?? null });

  return (
    <View className="flex-1 bg-base" style={{ paddingTop: insets.top }}>
      <View className="h-14 flex-row items-center gap-2 px-2">
        <Pressable accessibilityRole="button" accessibilityLabel="Passo anterior" disabled={passo === 0} onPress={() => (setErro(null), setPasso(passo - 1))} className={`h-12 w-12 items-center justify-center rounded-full active:bg-surface-1 ${passo === 0 ? 'opacity-0' : ''}`}>
          <Icone icone={ArrowLeft} cor="lavClara" />
        </Pressable>
        <View accessibilityRole="progressbar" accessibilityLabel={`Passo ${passo + 1} de ${PASSOS.length}`} className="flex-1 flex-row gap-1.5">
          {PASSOS.map((x, i) => (
            <View key={x.titulo} className={`h-1.5 flex-1 rounded-full ${i <= passo ? 'bg-brand' : 'bg-surface-2'}`} />
          ))}
        </View>
        <Pressable accessibilityRole="button" onPress={sair} className="h-12 justify-center px-3">
          <Texto v="corpo" cor="lavSuave" style={{ fontSize: 15 }}>
            Pular
          </Texto>
        </Pressable>
      </View>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Animated.ScrollView key={passo} {...(calmo ? {} : { entering: FadeInRight.duration(260) })} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}>
          <Texto v="tag" cor="lavSuave" className="mt-3">
            Passo {passo + 1} de {PASSOS.length}
          </Texto>
          <Texto v="h2" cor="lavClara" accessibilityRole="header" className="mt-2">
            {p.titulo}
          </Texto>
          <Texto v="legenda" cor="lavSuave" className="mt-1.5">
            {p.texto}
          </Texto>
          <View className="mt-6 gap-2.5">
            {passo === 0 ? (
              <>
                {BUSINESS_TYPES.map((b) => (
                  <Opcao key={b.value} on={v.segment === b.value} rotulo={b.label} onPress={() => mudar({ segment: b.value })} />
                ))}
                {v.segment === 'other' ? <Campo tom="escuro" rotulo="Qual é o seu ramo" placeholder="Ex.: oficina de bicicletas" value={v.segmentOther} maxLength={60} onChangeText={(t) => mudar({ segmentOther: t })} /> : null}
              </>
            ) : null}
            {passo === 1 ? SALES_CHANNELS.map((c) => <Opcao key={c.value} varias on={v.salesChannels.includes(c.value)} rotulo={c.label} onPress={() => alternar('salesChannels', c.value)} />) : null}
            {passo === 2 ? TEAM_SIZES.map((t) => <Opcao key={t.value} on={v.teamSize === t.value} rotulo={t.label} onPress={() => mudar({ teamSize: t.value })} />) : null}
            {passo === 3 ? PAINS.map((d) => <Opcao key={d.value} varias on={v.pains.includes(d.value)} rotulo={d.label} onPress={() => alternar('pains', d.value)} />) : null}
            {ultimo ? (
              <>
                {atalhos.length ? (
                  <Resumo titulo="Comece por aqui">
                    <View className="flex-row flex-wrap gap-2">
                      {atalhos.map((a) => (
                        <View key={a.id} className="rounded-full bg-surface-2 px-3 py-1.5">
                          <Texto v="legenda" cor="lavClara" style={{ fontSize: 14 }}>
                            {a.title}
                          </Texto>
                        </View>
                      ))}
                    </View>
                  </Resumo>
                ) : null}
                <Resumo titulo="Como chamar quem compra?">
                  <View accessibilityRole="radiogroup" accessibilityLabel="Como chamar quem compra" className="flex-row flex-wrap gap-2">
                    {TERMOS.map((t) => {
                      const on = v.customerTerm === t.value || (t.value === 'auto' && v.customerTerm === 'cliente');
                      return (
                        <Pressable key={t.value} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => mudar({ customerTerm: t.value })} className={`h-11 justify-center rounded-full border px-4 ${on ? 'border-lav-deco bg-lav-deco' : 'border-line'}`}>
                          <Texto v="corpo" cor={on ? 'ink' : 'lavSuave'} style={{ fontSize: 15 }}>
                            {t.label}
                          </Texto>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Texto v="corpo" cor="lavClara" style={{ fontSize: 15 }}>
                    Você vai ver “{vocab.customers}” e “{vocab.products}” nas telas.
                  </Texto>
                </Resumo>
                <Resumo titulo="Plano sugerido" destaque>
                  <Texto v="h4" cor="lavClara">
                    {PLAN_LABEL[sugestao.plano]}
                  </Texto>
                  <Texto v="legenda" cor="lavSuave">
                    {sugestao.motivo}
                  </Texto>
                </Resumo>
              </>
            ) : null}
          </View>
          {erro ? (
            <Texto v="legenda" cor="erro" accessibilityRole="alert" className="mt-4">
              {erro}
            </Texto>
          ) : null}
        </Animated.ScrollView>
        <View className="px-5 pt-2" style={{ paddingBottom: insets.bottom + 16 }}>
          <Botao titulo={ultimo ? (primeira ? 'Abrir meu painel' : 'Salvar') : 'Continuar'} {...(ultimo ? { icone: Check } : {})} cheio tamanho="lg" carregando={salvar.isPending} onPress={() => (ultimo ? void gravar() : seguir())} />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
