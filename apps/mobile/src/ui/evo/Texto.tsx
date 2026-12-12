import { colors, typeScale, type ColorToken, type TypeToken } from '@evo/ui-tokens';
import { Text, type TextProps } from 'react-native';

import { familia, type Peso } from './fontes';

export type TextoProps = TextProps & {
  /** Variante da escala tipográfica (num, h1 a h4, corpo, legenda, tag, dado). */
  v?: TypeToken;
  /** Cor pelo nome do token. O padrão é `ink`, para texto sobre a folha lavanda. */
  cor?: ColorToken;
  /** Troca o peso da variante (a fonte mono só tem 400 e 500). */
  peso?: Peso;
};

/** Texto do app. Use no lugar de `Text` para pegar fonte, tamanho, entrelinha e cor dos tokens. */
export function Texto({ v = 'corpo', cor = 'ink', peso, style, ...resto }: TextoProps) {
  const t = typeScale[v];
  const tabular = v === 'num' || v === 'dado';
  return (
    <Text
      {...resto}
      style={[
        {
          fontFamily: familia(peso ?? (t.weight as Peso), t.mono),
          fontSize: t.size,
          lineHeight: t.line,
          letterSpacing: t.tracking * t.size,
          color: colors[cor],
        },
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        style,
      ]}
    />
  );
}
