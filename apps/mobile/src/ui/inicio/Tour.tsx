import { ArrowLeft, ArrowRight, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { medirAlvo, mudarGuia, type AlvoTour, type Area } from '@/lib/guia';
import { Icone, Texto } from '@/ui/evo';

const PASSOS: readonly { alvo?: AlvoTour; titulo: string; texto: string }[] = [
  { titulo: 'Boas-vindas à Evo', texto: 'Em 1 minuto eu te mostro onde fica cada coisa. Pode pular quando quiser.' },
  { alvo: 'kpis', titulo: 'Seu caixa num relance', texto: 'Deslize para o lado: vendido no mês e no ano, com o lucro em R$.' },
  { alvo: 'criar', titulo: 'Tudo começa no +', texto: 'Nova venda, cliente, produto ou compra. O estoque baixa sozinho a cada venda.' },
  { alvo: 'busca', titulo: 'Ache qualquer coisa', texto: 'Busque cliente, produto, fornecedor ou página.' },
  { alvo: 'passos', titulo: 'Seus primeiros passos', texto: 'Siga essa lista para deixar o app com a cara do seu negócio. Cada item marca sozinho.' },
];
const FOLGA = 6;
const MOLDURA = 1500;
const SOMBRA = 'rgba(10, 11, 30, 0.76)';
const cubo = require('../../../assets/images/cubo.png') as number;

/** Tour de boas-vindas: destaca um pedaço da tela por vez, com o cartão na zona do polegar. */
export function Tour({ nome, rolarAte }: { nome: string; rolarAte: (alvo: AlvoTour) => Promise<void> }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const calmo = useReducedMotion();
  const [i, setI] = useState(0);
  const [area, setArea] = useState<Area | null>(null);
  const passo = PASSOS[i]!;
  const ultimo = i === PASSOS.length - 1;
  const fechar = () => mudarGuia({ tourAberto: false, tourFeito: true });

  useEffect(() => {
    let vale = true;
    const alvo = PASSOS[i]?.alvo;
    void (async () => {
      if (alvo) await rolarAte(alvo);
      const a = alvo ? await medirAlvo(alvo) : null;
      if (vale) setArea(a && a.y < height && a.y + a.h > 0 ? a : null);
    })();
    return () => {
      vale = false;
    };
  }, [i, rolarAte, width, height]);

  const r = area && { x: area.x - FOLGA, y: area.y - FOLGA, w: area.w + FOLGA * 2, h: area.h + FOLGA * 2 };
  const noAlto = !!area && area.y > height * 0.5;
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={fechar}>
      <View accessibilityViewIsModal accessibilityLabel="Tour de boas-vindas" className="flex-1">
        {r ? (
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
            {/* escuro em volta do alvo: uma moldura enorme, com o furo já arredondado */}
            <View style={{ position: 'absolute', left: r.x - MOLDURA, top: r.y - MOLDURA, width: r.w + MOLDURA * 2, height: r.h + MOLDURA * 2, borderWidth: MOLDURA, borderColor: SOMBRA, borderRadius: MOLDURA + 18 }} />
            <View className="rounded-[18px] border-2 border-lav-deco" style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h }} />
          </View>
        ) : (
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: SOMBRA }} />
        )}
        <Animated.View
          key={i}
          {...(calmo ? {} : { entering: (noAlto ? FadeInDown : FadeInUp).duration(220) })}
          style={[{ position: 'absolute', left: 12, right: 12 }, noAlto ? { top: insets.top + 16 } : { bottom: insets.bottom + 16 }]}>
          <View className="rounded-[24px] border border-line bg-surface-1 p-5">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-3">
                {i === 0 ? <Image source={cubo} accessibilityElementsHidden style={{ width: 32, height: 32 }} resizeMode="contain" /> : null}
                <Texto v="tag" cor="lavDeco" accessibilityLabel={`Passo ${i + 1} de ${PASSOS.length}`}>
                  [{String(i + 1).padStart(2, '0')}/{String(PASSOS.length).padStart(2, '0')}]
                </Texto>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Fechar o tour" onPress={fechar} className="-m-3 h-12 w-12 items-center justify-center rounded-full active:bg-surface-2">
                <Icone icone={X} tamanho={20} cor="lavSuave" />
              </Pressable>
            </View>
            <Texto v="h3" cor="lavClara" accessibilityRole="header" className="mt-2">
              {i === 0 && nome ? `Boas-vindas, ${nome}.` : passo.titulo}
            </Texto>
            <Texto v="corpo" cor="lavSuave" className="mt-1.5" style={{ fontSize: 15, lineHeight: 22 }}>
              {passo.texto}
            </Texto>
            <View className="mt-4 flex-row items-center gap-1.5" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {PASSOS.map((p, k) => (
                <View key={p.titulo} className={`h-1.5 rounded-full bg-lav-deco ${k === i ? 'w-5' : 'w-1.5 opacity-30'}`} />
              ))}
            </View>
            <View className="mt-4 flex-row items-center gap-2">
              <Pressable accessibilityRole="button" onPress={fechar} className="h-12 justify-center px-2">
                <Texto v="corpo" cor="lavSuave" style={{ fontSize: 15 }}>
                  Pular
                </Texto>
              </Pressable>
              <View className="flex-1" />
              {i > 0 ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Passo anterior" onPress={() => setI(i - 1)} className="h-12 w-12 items-center justify-center rounded-[14px] border border-line active:bg-surface-2">
                  <Icone icone={ArrowLeft} tamanho={20} cor="lavClara" />
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="button" onPress={() => (ultimo ? fechar() : setI(i + 1))} className="h-12 flex-row items-center gap-2 rounded-[14px] bg-lav-clara px-5 active:opacity-80">
                <Texto v="corpo" peso={500} style={{ fontSize: 15 }}>
                  {ultimo ? 'Começar' : 'Próximo'}
                </Texto>
                {ultimo ? null : <Icone icone={ArrowRight} tamanho={20} cor="ink" />}
              </Pressable>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
