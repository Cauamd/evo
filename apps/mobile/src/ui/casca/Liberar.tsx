import { FEATURES, LEVEL_LABEL, minPlanForModule, moduleInfo, planById, planPriceLabel, vocabLabel, type LeveledModule, type ModuleLevel, type PlanInfo, type Vocabulary } from '@evo/core';
import { useFeature, useModuleLevel, usePermissions, useVocab } from '@evo/data';
import { useRouter } from 'expo-router';
import { Lock, ShieldOff } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { rota } from '@/lib/ir';
import { ofertaDoModulo } from '@/lib/vitrine';
import { Botao, Icone, Sheet, Texto, Vazio } from '@/ui/evo';

import { useCasca } from './CascaContext';
import { Page } from './Page';

export type AlvoLiberar = { tipo: 'modulo'; modulo: LeveledModule; nivel?: ModuleLevel } | { tipo: 'recurso'; recurso: string };

type Copia = { titulo: string; nome: string; plano: PlanInfo; oQue?: string };

/** Textos do "Liberar": o que é, o plano mínimo e o que vem junto. */
function copiaDe(alvo: AlvoLiberar, vocab: Vocabulary): Copia {
  if (alvo.tipo === 'recurso') {
    const f = FEATURES.find((x) => x.id === alvo.recurso);
    return { titulo: 'Liberar este recurso', nome: f?.name ?? 'Este recurso', plano: planById(f?.minPlan ?? 'deluxe'), ...(f ? { oQue: f.benefit } : {}) };
  }
  const nivel = alvo.nivel ?? 'basico';
  const rotulo = vocabLabel(moduleInfo(alvo.modulo)?.label ?? 'Este módulo', vocab);
  const inclui = ofertaDoModulo(alvo.modulo)?.niveis?.[nivel];
  return {
    titulo: 'Liberar este módulo',
    nome: nivel === 'basico' ? rotulo : `${rotulo} no nível ${LEVEL_LABEL[nivel]}`,
    plano: planById(minPlanForModule(alvo.modulo, nivel)),
    ...(inclui ? { oQue: `Inclui: ${inclui}.` } : {}),
  };
}

/** Folha "Liberar": nada some sem explicar o porquê, o plano mínimo e o preço. */
export function LiberarSheet({ alvo, aberta, aoFechar }: { alvo: AlvoLiberar | null; aberta: boolean; aoFechar: () => void }) {
  const router = useRouter();
  const vocab = useVocab();
  const { isOwner } = usePermissions();
  if (!alvo) return null;
  const { titulo, nome, plano, oQue } = copiaDe(alvo, vocab);
  const ir = (r: string) => {
    aoFechar();
    router.push(rota(r));
  };
  return (
    <Sheet
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={titulo}
      descricao={`${nome} não está no seu plano atual. Vem a partir do plano ${plano.name}.`}
      rodape={
        isOwner ? (
          <View className="gap-2">
            <Botao titulo={`Liberar com o ${plano.name}`} cheio tamanho="lg" onPress={() => ir(`/planos?assinar=${plano.id}`)} />
            <Botao titulo="Comparar planos" variante="fantasma" cheio onPress={() => ir('/planos')} />
          </View>
        ) : (
          <Botao titulo="Entendi" variante="secundario" cheio onPress={aoFechar} />
        )
      }>
      <View className="gap-3">
        <View className="flex-row items-center justify-between gap-3 rounded-[14px] border border-line-light bg-white px-4 py-3">
          <Texto v="legenda" cor="inkSoft" style={{ fontSize: 14 }}>
            Plano mínimo: {plano.name}
          </Texto>
          <Texto v="dado" style={{ fontSize: 18 }}>
            {planPriceLabel(plano)}
          </Texto>
        </View>
        {oQue ? (
          <Texto v="legenda" cor="inkSoft" style={{ fontSize: 14, lineHeight: 22 }}>
            {oQue}
          </Texto>
        ) : null}
        <View className="flex-row items-center gap-3 rounded-[14px] bg-lav-clara px-4 py-3">
          <Icone icone={Lock} tamanho={20} cor="indigo" />
          <Texto v="legenda" style={{ flex: 1, fontSize: 14, lineHeight: 22 }}>
            {isOwner ? 'Seus dados continuam salvos. Ao mudar de plano, tudo abre na hora.' : 'Só o dono da empresa pode mudar o plano. Fale com a pessoa responsável.'}
          </Texto>
        </View>
      </View>
    </Sheet>
  );
}

function CartaoTrava({ titulo, texto, onPress }: { titulo: string; texto: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${titulo}: bloqueado. ${texto}`} onPress={onPress} className="flex-row items-center gap-3 rounded-card border border-dashed border-indigo/30 bg-white/60 px-4 py-4 active:bg-white">
      <View className="h-11 w-11 items-center justify-center rounded-[12px] bg-lav-clara">
        <Icone icone={Lock} tamanho={18} cor="indigo" />
      </View>
      <View className="min-w-0 flex-1">
        <Texto v="corpo" peso={600}>
          {titulo}
        </Texto>
        <Texto v="legenda" cor="inkSoft">
          {texto}
        </Texto>
      </View>
    </Pressable>
  );
}

/** Mostra o conteúdo se o plano tem o recurso; se não, o cartão com cadeado que abre o "Liberar". */
export function TravaRecurso({ recurso, titulo, children }: { recurso: string; titulo?: string; children?: ReactNode }) {
  const tem = useFeature(recurso);
  const { liberar } = useCasca();
  if (tem) return <>{children}</>;
  const f = FEATURES.find((x) => x.id === recurso);
  const plano = planById(f?.minPlan ?? 'deluxe');
  return <CartaoTrava titulo={titulo ?? f?.name ?? 'Recurso'} texto={`A partir do plano ${plano.name}. ${f?.benefit ?? ''}`.trim()} onPress={() => liberar({ tipo: 'recurso', recurso })} />;
}

/** O mesmo, para um nível mais alto de um módulo que a empresa já usa. */
export function TravaNivel({ modulo, nivel, titulo, children }: { modulo: LeveledModule; nivel: ModuleLevel; titulo: string; children?: ReactNode }) {
  const tem = useModuleLevel(modulo, nivel);
  const { liberar } = useCasca();
  if (tem) return <>{children}</>;
  const plano = planById(minPlanForModule(modulo, nivel));
  return <CartaoTrava titulo={titulo} texto={`Nível ${LEVEL_LABEL[nivel]} (plano ${plano.name}). Toque para ver como liberar.`} onPress={() => liberar({ tipo: 'modulo', modulo, nivel })} />;
}

/** Tela inteira de um recurso fora do plano: o que é, quanto custa e como liberar. */
export function TelaBloqueada({ titulo, recurso }: { titulo: string; recurso: string }) {
  const router = useRouter();
  const { isOwner } = usePermissions();
  const f = FEATURES.find((x) => x.id === recurso);
  const plano = planById(f?.minPlan ?? 'deluxe');
  return (
    <Page titulo={titulo} voltar>
      <Vazio
        icone={Lock}
        titulo={`${f?.name ?? titulo} vem a partir do plano ${plano.name}`}
        texto={`${f?.benefit ?? ''} Por ${planPriceLabel(plano)} você libera. Seus dados continuam salvos.`.trim()}
        acao={
          isOwner ? (
            <View className="gap-2 self-stretch">
              <Botao titulo={`Liberar com o ${plano.name}`} cheio onPress={() => router.push(rota(`/planos?assinar=${plano.id}`))} />
              <Botao titulo="Comparar planos" variante="fantasma" cheio onPress={() => router.push(rota('/planos'))} />
            </View>
          ) : undefined
        }
      />
    </Page>
  );
}

/** Área fora do perfil da pessoa (ADR 0030). */
export function SemAcesso({ titulo }: { titulo: string }) {
  const router = useRouter();
  return (
    <Page titulo={titulo} voltar>
      <Vazio
        icone={ShieldOff}
        titulo="Sem acesso a esta área"
        texto="O dono da empresa escolhe o que cada pessoa vê. Peça para ele liberar em Equipe, Acessos."
        acao={<Botao titulo="Ir para o meu painel" variante="secundario" onPress={() => router.replace(rota('/meu-painel'))} />}
      />
    </Page>
  );
}
