import { ActivityIndicator, View } from 'react-native';

import { colors } from './tema';
import { Texto } from './Texto';

/** Tela cheia de espera (abertura do app, troca de empresa). */
export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={texto} className="flex-1 items-center justify-center gap-3 bg-base">
      <ActivityIndicator color={colors.lavDeco} />
      <Texto v="legenda" cor="lavSuave">
        {texto}
      </Texto>
    </View>
  );
}
