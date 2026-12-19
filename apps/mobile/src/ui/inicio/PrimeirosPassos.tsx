import { useFirstSteps } from '@evo/data';
import { useRouter } from 'expo-router';
import { Check, ChevronDown, ChevronRight, X } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { alvoDoTour, mudarGuia, useGuia } from '@/lib/guia';
import { rota } from '@/lib/ir';
import { Icone, Texto, colors } from '@/ui/evo';

const ITENS = [
  { id: 'produto', rotulo: 'Cadastrar um produto', rota: '/produtos/form', tempo: '20 s' },
  { id: 'cliente', rotulo: 'Cadastrar um cliente', rota: '/clientes/form', tempo: '30 s' },
  { id: 'venda', rotulo: 'Registrar a primeira venda', rota: '/vendas/nova', tempo: '1 min' },
  { id: 'fornecedor', rotulo: 'Cadastrar um fornecedor', rota: '/fornecedores?novo=1', tempo: '30 s' },
] as const;

/** Primeiros passos: recolhe, marca sozinho (lido do banco) e some quando a pessoa quiser. */
export function PrimeirosPassos() {
  const router = useRouter();
  const guia = useGuia();
  const feitos = useFirstSteps().data;
  const itens = ITENS.filter((i) => feitos?.[i.id] != null);
  const prontos = itens.filter((i) => feitos?.[i.id]).length;
  const completo = prontos === itens.length;
  const recolhido = guia.passosRecolhidos;
  const parte = itens.length ? prontos / itens.length : 0;
  const barra = useAnimatedStyle(() => ({ width: withTiming(`${parte * 100}%`, { duration: 350 }) }));
  const seta = useAnimatedStyle(() => ({ transform: [{ rotate: withTiming(recolhido ? '-90deg' : '0deg', { duration: 180 }) }] }));
  if (!guia.pronto || guia.passosEscondidos || !feitos || !itens.length) return null;

  return (
    <View ref={alvoDoTour('passos')} collapsable={false} className="overflow-hidden rounded-card border border-line-light bg-white">
      <View className="flex-row items-center gap-1 p-4 pr-2">
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: !recolhido }} accessibilityLabel={`Primeiros passos: ${prontos} de ${itens.length} prontos`} onPress={() => mudarGuia({ passosRecolhidos: !recolhido })} className="min-h-12 min-w-0 flex-1 flex-row items-center gap-3">
          <View className="min-w-0 flex-1">
            <View className="flex-row items-center gap-2">
              <Texto v="h4">{completo ? 'Tudo pronto.' : 'Primeiros passos'}</Texto>
              <View className="rounded-[4px] border border-indigo/20 px-1.5 py-0.5">
                <Texto v="tag" cor="indigo">
                  {prontos}/{itens.length}
                </Texto>
              </View>
            </View>
            <View className="mt-2 h-1.5 overflow-hidden rounded-full bg-indigo/10">
              <Animated.View style={[{ height: '100%', borderRadius: 99, backgroundColor: completo ? colors.sucesso : colors.brand }, barra]} />
            </View>
          </View>
          <Animated.View style={[{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }, seta]}>
            <Icone icone={ChevronDown} tamanho={20} cor="inkSoft" />
          </Animated.View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Esconder primeiros passos" onPress={() => mudarGuia({ passosEscondidos: true })} className="h-12 w-12 items-center justify-center rounded-full active:bg-lav-clara">
          <Icone icone={X} tamanho={20} cor="inkSoft" />
        </Pressable>
      </View>
      {recolhido
        ? null
        : itens.map((it) => {
            const ok = !!feitos[it.id];
            return (
              <Pressable key={it.id} accessibilityRole="button" accessibilityLabel={ok ? `${it.rotulo}, feito` : it.rotulo} disabled={ok} onPress={() => router.push(rota(it.rota))} className="min-h-14 flex-row items-center gap-3 border-t border-line-light px-4 active:bg-lav-clara">
                <View className={`h-6 w-6 items-center justify-center rounded-full border-2 ${ok ? 'border-sucesso bg-sucesso' : 'border-indigo/25'}`}>{ok ? <Icone icone={Check} tamanho={14} cor="ink" espessura={3} /> : null}</View>
                <Texto v="corpo" cor={ok ? 'inkSoft' : 'ink'} style={[{ flex: 1, fontSize: 15 }, ok ? { textDecorationLine: 'line-through' } : null]}>
                  {it.rotulo}
                </Texto>
                {ok ? null : (
                  <>
                    <Texto v="tag" cor="inkSoft">
                      {it.tempo}
                    </Texto>
                    <Icone icone={ChevronRight} tamanho={20} cor="inkSoft" />
                  </>
                )}
              </Pressable>
            );
          })}
    </View>
  );
}
