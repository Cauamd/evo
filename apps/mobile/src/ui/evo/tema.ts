import { colors, shadows, type ShadowToken } from '@evo/ui-tokens';
import type { ViewStyle } from 'react-native';

export { colors };

/** Sombra dos tokens no formato do React Native (o desfoque do CSS vale o dobro do `shadowRadius`). */
export function sombra(nome: ShadowToken): ViewStyle {
  const s = shadows[nome];
  return {
    shadowColor: s.color,
    shadowOpacity: s.opacity,
    shadowRadius: s.radius / 2,
    shadowOffset: { width: 0, height: s.offsetY },
    elevation: s.elevation,
  };
}

/** Sombra leve dos cards brancos (`--shadow-soft-sm` do protótipo). */
export const sombraSuave: ViewStyle = {
  shadowColor: colors.indigo,
  shadowOpacity: 0.06,
  shadowRadius: 1,
  shadowOffset: { width: 0, height: 1 },
  elevation: 1,
};
