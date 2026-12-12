import type { LucideIcon } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { Icone, Texto } from '@/ui/evo';

/** Cartão de atalho das folhas escuras. `destaque` pinta a borda de coral (a ação principal). */
export function Atalho({
  icone,
  rotulo,
  texto,
  onPress,
  destaque,
  compacto,
}: {
  icone: LucideIcon;
  rotulo: string;
  texto?: string;
  onPress: () => void;
  destaque?: boolean;
  compacto?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto ? `${rotulo}. ${texto}` : rotulo}
      onPress={onPress}
      className={`rounded-[20px] border active:opacity-80 ${destaque ? 'border-coral/50 bg-coral/10' : 'border-line bg-surface-2'} ${
        compacto ? 'min-h-[104px] items-center justify-center gap-2 px-2 py-3' : 'min-h-32 items-start justify-between p-4'
      }`}>
      <Icone icone={icone} tamanho={compacto ? 28 : 28} cor={destaque ? 'coral' : compacto ? 'lavClara' : 'lavDeco'} />
      <Texto v="corpo" cor="lavClara" peso={compacto ? 400 : 500} className={compacto ? 'text-center' : ''} style={{ fontSize: compacto ? 13 : 16, lineHeight: compacto ? 17 : 22 }}>
        {rotulo}
      </Texto>
      {texto && compacto ? (
        <Texto v="legenda" cor="coral" className="text-center" style={{ fontSize: 11, lineHeight: 14 }}>
          {texto}
        </Texto>
      ) : null}
      {texto && !compacto ? (
        <Texto v="legenda" cor="lavSuave">
          {texto}
        </Texto>
      ) : null}
    </Pressable>
  );
}
