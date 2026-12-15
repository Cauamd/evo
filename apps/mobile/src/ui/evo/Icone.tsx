import type { ColorToken } from '@evo/ui-tokens';
import type { LucideIcon } from 'lucide-react-native';

import { colors } from './tema';

/**
 * Ícone de linha (lucide, traço 1,75 como no protótipo). Recebe o componente, não o nome, para o bundle
 * levar só os ícones usados: `<Icone icone={Home} />`. É decorativo; quem toca leva o rótulo no botão.
 */
export function Icone({
  icone: Componente,
  tamanho = 24,
  cor = 'ink',
  espessura = 1.75,
  corHex,
}: {
  icone: LucideIcon;
  tamanho?: number;
  cor?: ColorToken;
  espessura?: number;
  /** Cor fora dos tokens (marca própria). Vence `cor`. */
  corHex?: string | undefined;
}) {
  return (
    <Componente
      size={tamanho}
      color={corHex ?? colors[cor]}
      strokeWidth={espessura}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
