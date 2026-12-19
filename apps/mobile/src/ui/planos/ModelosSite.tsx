import { Check } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { SITE_MODELOS } from '@/lib/vitrine';
import { Icone, Texto } from '@/ui/evo';

/** Grade dos modelos de página, com uma miniatura nas cores de cada um. */
export function ModelosSite({ valor, onChange }: { valor: string | null; onChange: (id: string) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Modelo do site" className="flex-row flex-wrap justify-between gap-y-3">
      {SITE_MODELOS.map((m) => {
        const on = valor === m.id;
        const [fundo, frente] = m.cores;
        return (
          <Pressable key={m.id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`Modelo ${m.nome}: ${m.estilo}`} onPress={() => onChange(m.id)} style={{ width: '48.5%' }} className={`rounded-[16px] border-2 bg-white p-2 active:opacity-80 ${on ? 'border-indigo' : 'border-line-light'}`}>
            <View style={{ backgroundColor: fundo, height: 84 }} className="justify-between rounded-[10px] p-2.5">
              <View className="flex-row justify-between">
                <View style={{ backgroundColor: frente }} className="h-1.5 w-8 rounded-full" />
                <View style={{ backgroundColor: frente, opacity: 0.35 }} className="h-1.5 w-8 rounded-full" />
              </View>
              <View className="gap-1.5">
                <View style={{ backgroundColor: frente }} className="h-2 w-20 rounded-full" />
                <View style={{ backgroundColor: frente, opacity: 0.4 }} className="h-1.5 w-14 rounded-full" />
                <View style={{ backgroundColor: frente }} className="h-3 w-10 rounded-full" />
              </View>
            </View>
            <View className="mt-2 flex-row items-center justify-between px-1">
              <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
                {m.nome}
              </Texto>
              {on ? <Icone icone={Check} tamanho={16} cor="indigo" /> : null}
            </View>
            <Texto v="legenda" cor="inkSoft" className="px-1 pb-1" style={{ fontSize: 12, lineHeight: 16 }}>
              {m.estilo}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}
