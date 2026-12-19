import { LEVEL_LABEL, evoWhatsAppLink, planPriceLabel, planWhatsAppMessage, type BillingCycle, type PlanInfo } from '@evo/core';
import { Lock, LockOpen, MessageCircle, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toque } from '@/lib/haptica';
import { OFERTAS, nivelDaOferta, novidadesDo } from '@/lib/vitrine';
import { Botao, Icone, Texto, avisar } from '@/ui/evo';

/** Tela cheia de contratação: mostra o que abre, o resumo e termina no WhatsApp da Evo. */
export function Assinar({ plano, ciclo, onFechar, onConcluir }: { plano: PlanInfo; ciclo: BillingCycle; onFechar: () => void; onConcluir: () => void }) {
  const insets = useSafeAreaInsets();
  const calmo = useReducedMotion();
  const itens = [
    ...OFERTAS.flatMap((o) => {
      const n = nivelDaOferta(plano.id, o);
      return n ? [`${o.nome} · ${LEVEL_LABEL[n]}`] : [];
    }),
    ...(plano.id === 'deluxe' ? novidadesDo('deluxe').slice(0, 4).map((f) => f.name) : []),
  ];
  const [abertos, setAbertos] = useState(calmo ? itens.length : 0);
  useEffect(() => {
    if (abertos >= itens.length) return;
    const t = setTimeout(() => {
      toque();
      setAbertos((n) => n + 1);
    }, abertos ? 200 : 700);
    return () => clearTimeout(t);
  }, [abertos, itens.length]);

  const finalizar = () => {
    void Linking.openURL(evoWhatsAppLink(planWhatsAppMessage(plano, ciclo))).catch(() => avisar('Não deu para abrir o WhatsApp', { tom: 'erro' }));
    onConcluir();
  };

  return (
    <Modal visible animationType="fade" onRequestClose={onFechar} statusBarTranslucent>
      <View className="flex-1 bg-base">
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingTop: insets.top + 64, paddingBottom: insets.bottom + 24, paddingHorizontal: 20 }}>
          <Animated.View {...(calmo ? {} : { entering: FadeInDown.duration(350) })} style={{ alignItems: 'center' }}>
            <View className="h-14 w-14 items-center justify-center rounded-[18px] bg-surface-2">
              <Icone icone={LockOpen} tamanho={26} cor="lavDeco" />
            </View>
            <Texto v="h3" cor="lavClara" accessibilityRole="header" className="mt-5 text-center">
              Boa escolha! Vamos liberar o {plano.name}
            </Texto>
            <Texto v="corpo" cor="lavSuave" className="mt-2 text-center" style={{ fontSize: 15 }}>
              Olha o que abre para você:
            </Texto>
          </Animated.View>
          <View className="mt-6 gap-2">
            {itens.map((t, i) => {
              const on = i < abertos;
              return (
                <View key={t} className={`flex-row items-center gap-3 rounded-[14px] border px-3.5 py-2 ${on ? 'border-line bg-surface-2' : 'border-line bg-surface-1'}`}>
                  <View className="h-7 w-7 items-center justify-center rounded-full bg-white/10">
                    {on ? (
                      <Animated.View key="aberto" {...(calmo ? {} : { entering: ZoomIn.duration(180) })}>
                        <Icone icone={LockOpen} tamanho={16} cor="sucesso" />
                      </Animated.View>
                    ) : (
                      <Icone icone={Lock} tamanho={16} cor="lavSuave" />
                    )}
                  </View>
                  <Texto v="legenda" cor={on ? 'lavClara' : 'lavSuave'} style={{ flex: 1, fontSize: 14 }}>
                    {t}
                  </Texto>
                </View>
              );
            })}
          </View>
          <View className="mt-6 gap-3 rounded-[18px] border border-line bg-surface-1 p-4">
            <View className="flex-row gap-3">
              <Resumo rotulo="Plano" valor={plano.name} />
              <Resumo rotulo="Ciclo" valor={ciclo === 'monthly' ? 'Mensal' : 'Anual'} />
            </View>
            <Resumo rotulo="Valor" valor={planPriceLabel(plano, ciclo)} grande />
          </View>
          <Texto v="legenda" cor="lavSuave" className="mt-3 text-center">
            A Evo confirma o pagamento pelo WhatsApp e o plano muda sozinho.
          </Texto>
          <View className="mt-5 gap-2">
            <Botao titulo="Finalizar pelo WhatsApp" icone={MessageCircle} tamanho="lg" cheio onPress={finalizar} />
            <Botao titulo="Voltar" variante="escuro" cheio onPress={onFechar} />
          </View>
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={onFechar} style={{ position: 'absolute', right: 16, top: insets.top + 12 }} className="h-11 w-11 items-center justify-center rounded-full border border-line bg-surface-1 active:opacity-70">
          <Icone icone={X} cor="lavClara" />
        </Pressable>
      </View>
    </Modal>
  );
}

function Resumo({ rotulo, valor, grande }: { rotulo: string; valor: string; grande?: boolean }) {
  return (
    <View className="flex-1">
      <Texto v="legenda" cor="lavSuave">
        {rotulo}
      </Texto>
      <Texto v={grande ? 'dado' : 'h4'} cor="lavClara" style={grande ? { fontSize: 22, lineHeight: 28 } : {}}>
        {valor}
      </Texto>
    </View>
  );
}
