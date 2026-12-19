import { PLAN_LABEL, groupBySection, vocabLabel } from '@evo/core';
import { useAuth, useModules, usePermissions, usePlan, useSubscription, useVocab } from '@evo/data';
import { useRouter } from 'expo-router';
import { ChevronRight, Gem, LogOut } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { rota } from '@/lib/ir';
import { menuVisivel, secaoDo } from '@/lib/menu';
import { Botao, Icone, Sheet, Texto } from '@/ui/evo';

import { Atalho } from './Atalho';
import { useCasca } from './CascaContext';

/** Folha "Mais": o plano no alto e as telas em seções. Item fora do plano aparece com cadeado e explica como liberar. */
export function MenuMais({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const router = useRouter();
  const { signOut } = useAuth();
  const { modules } = useModules();
  const { liberar } = useCasca();
  const vocab = useVocab();
  const plano = usePlan();
  const assinatura = useSubscription();
  const { can, canRoute, isOwner } = usePermissions();
  const itens = menuVisivel({ modulos: modules, plano, dono: isOwner, veCusto: can('see_costs'), podeRota: canRoute });
  const ir = (r: string) => {
    aoFechar();
    router.push(rota(r));
  };

  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} escura titulo="Mais" descricao={isOwner ? 'Todos os módulos do Evo' : 'As áreas liberadas para você'}>
      {isOwner && assinatura.data ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Plano ${PLAN_LABEL[plano]}. Ver planos`} onPress={() => ir('/planos')} className="mb-4 min-h-[56px] flex-row items-center gap-3 rounded-card border border-line bg-surface-2 px-4 py-3 active:opacity-80">
          <Icone icone={Gem} tamanho={22} cor="lavDeco" />
          <View className="min-w-0 flex-1">
            <Texto v="corpo" cor="lavClara" peso={500}>
              {assinatura.data.state === 'trial' ? 'Teste grátis' : `Plano ${PLAN_LABEL[plano]}`}
            </Texto>
            <Texto v="legenda" cor="lavSuave">
              Ver planos e o que cada um libera
            </Texto>
          </View>
          <Icone icone={ChevronRight} tamanho={18} cor="lavSuave" />
        </Pressable>
      ) : null}
      {/* Mesmas seções da barra lateral da web (MENU_SECTIONS em @evo/core). */}
      {groupBySection(itens, secaoDo).map((g, gi) => (
        <View key={g.section} className={gi > 0 || !isOwner ? 'mt-4' : ''}>
          <Texto v="tag" cor="lavSuave" accessibilityRole="header" className="mb-2" style={{ textTransform: 'uppercase' }}>
            {g.label}
          </Texto>
          <View className="flex-row flex-wrap gap-2.5">
            {g.items.map((i) => (
              <View key={i.rota} style={{ width: '31%' }}>
                <Atalho
                  compacto
                  icone={i.icone}
                  rotulo={vocabLabel(i.rotulo, vocab)}
                  texto={i.trava ? `Plano ${i.trava.plano}` : undefined}
                  travado={!!i.trava}
                  onPress={() => (i.trava ? liberar(i.trava.alvo) : ir(i.rota))}
                />
              </View>
            ))}
          </View>
        </View>
      ))}
      <View className="mt-4">
        <Botao
          titulo="Sair da conta"
          variante="escuro"
          tamanho="lg"
          cheio
          icone={LogOut}
          onPress={() => {
            aoFechar();
            void signOut();
          }}
        />
      </View>
    </Sheet>
  );
}
