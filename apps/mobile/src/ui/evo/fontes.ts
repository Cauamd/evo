import { IBMPlexMono_400Regular, IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';

/**
 * Fontes do Evo: Inter no lugar da Evo Sans (os arquivos dela não estão no repositório, igual à web) e
 * IBM Plex Mono para números e etiquetas. No React Native cada peso é uma família, então o peso é escolhido aqui.
 */
export const fontesEvo = {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  IBMPlexMono_400Regular,
  IBMPlexMono_500Medium,
};

export type Peso = 400 | 500 | 600 | 700;

const SANS: Record<Peso, string> = {
  400: 'Inter_400Regular',
  500: 'Inter_500Medium',
  600: 'Inter_600SemiBold',
  700: 'Inter_700Bold',
};

/** Nome da família para o peso pedido. A fonte mono só tem 400 e 500. */
export function familia(peso: Peso, mono: boolean): string {
  if (mono) return peso >= 500 ? 'IBMPlexMono_500Medium' : 'IBMPlexMono_400Regular';
  return SANS[peso];
}
