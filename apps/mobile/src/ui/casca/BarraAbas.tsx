import { vocabLabel } from '@evo/core';
import { useModules, usePermissions, useVocab } from '@evo/data';
import { House, LayoutGrid, Plus, ShoppingBag, Smile, Users, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { alvoDoTour } from '@/lib/guia';
import { toque } from '@/lib/haptica';
import { Icone, sombra, Texto } from '@/ui/evo';

import { useCasca } from './CascaContext';

/** O que a barra precisa saber do navegador de abas (o Expo Router entrega mais, aqui só usamos isto). */
type PropsBarra = {
  state: { index: number; routes: { key: string; name: string }[] };
  navigateToTab: (chaveDaRota: string) => void;
};

type Aba = { rotulo: string; icone: LucideIcon; modulo?: string; rota?: string };
const ABAS: Record<string, Aba> = {
  index: { rotulo: 'Início', icone: House },
  vendas: { rotulo: 'Vendas', icone: ShoppingBag, modulo: 'sales', rota: '/vendas' },
  clientes: { rotulo: 'Clientes', icone: Users, modulo: 'customers', rota: '/clientes' },
};

const ALTURA_BARRA = 64;
const SALIENCIA = 28; // quanto o (+) sobe acima da barra

/** Barra inferior: Início | Vendas | (+) | Clientes | Mais. O (+) e o Mais abrem folhas, não são telas. */
export function BarraAbas({ state, navigateToTab }: PropsBarra) {
  const insets = useSafeAreaInsets();
  const { abrir, aberta } = useCasca();
  const { modules } = useModules();
  const { canRoute, isOwner } = usePermissions();
  const vocab = useVocab();
  const atual = state.routes[state.index]?.name ?? 'index';

  const aba = (nome: 'index' | 'vendas' | 'clientes') => {
    // O Início do funcionário é o painel dele.
    const def: Aba | undefined = nome === 'index' && !isOwner ? { rotulo: 'Meu painel', icone: Smile } : ABAS[nome];
    if (!def) return null;
    // Módulo desligado: a aba some, mas o espaço fica para o (+) continuar no centro.
    // Sem a tela no perfil do funcionário (ADR 0030), também some.
    if ((def.modulo && !(modules as string[]).includes(def.modulo)) || (def.rota && !canRoute(def.rota))) return <View key={nome} className="flex-1" />;
    const ativa = atual === nome && aberta !== 'mais';
    return (
      <Pressable
        key={nome}
        accessibilityRole="tab"
        accessibilityLabel={vocabLabel(def.rotulo, vocab)}
        accessibilityState={{ selected: ativa }}
        onPress={() => {
          if (!ativa) toque();
          const rota = state.routes.find((r) => r.name === nome);
          if (rota) navigateToTab(rota.key);
        }}
        className="h-16 flex-1 items-center justify-center gap-1">
        <View className={`absolute inset-x-2 inset-y-1.5 rounded-[16px] ${ativa ? 'bg-surface-2' : ''}`} />
        <View>
          <Icone icone={def.icone} cor={ativa ? 'lavClara' : 'lavSuave'} />
        </View>
        <Texto v="legenda" cor={ativa ? 'lavClara' : 'lavSuave'} peso={ativa ? 500 : 400} numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ fontSize: 11, lineHeight: 12 }}>
          {vocabLabel(def.rotulo, vocab)}
        </Texto>
      </Pressable>
    );
  };

  const maisAtivo = aberta === 'mais';
  return (
    // O contêiner é um pouco mais alto que a barra para o (+) ficar dentro da área que recebe toque.
    <View pointerEvents="box-none" style={{ height: ALTURA_BARRA + SALIENCIA + insets.bottom }}>
      <View
        className="absolute inset-x-0 bottom-0 flex-row items-start border-t border-line bg-surface-1 px-1"
        style={{ height: ALTURA_BARRA + insets.bottom }}>
        {aba('index')}
        {aba('vendas')}
        <View className="flex-1" />
        {aba('clientes')}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mais módulos"
          accessibilityState={{ expanded: maisAtivo }}
          onPress={() => {
            toque();
            abrir('mais');
          }}
          className="h-16 flex-1 items-center justify-center gap-1">
          <View className={`absolute inset-x-2 inset-y-1.5 rounded-[16px] ${maisAtivo ? 'bg-surface-2' : ''}`} />
          <View>
            <Icone icone={LayoutGrid} cor={maisAtivo ? 'lavClara' : 'lavSuave'} />
          </View>
          <Texto v="legenda" cor={maisAtivo ? 'lavClara' : 'lavSuave'} peso={maisAtivo ? 500 : 400} numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ fontSize: 11, lineHeight: 12 }}>
            Mais
          </Texto>
        </Pressable>
      </View>
      <View pointerEvents="box-none" className="absolute inset-x-0 top-0 items-center">
        <Pressable
          ref={alvoDoTour('criar')}
          accessibilityRole="button"
          accessibilityLabel="Criar: nova venda, cliente, produto ou compra"
          onPress={() => {
            toque();
            abrir('criar');
          }}
          style={sombra('fab')}
          className="h-16 w-16 items-center justify-center rounded-fab border-[6px] border-base bg-coral active:scale-95">
          <Icone icone={Plus} tamanho={32} cor="ink" espessura={2} />
        </Pressable>
      </View>
    </View>
  );
}
