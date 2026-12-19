import { View, type ViewProps } from 'react-native';

import { sombraSuave } from './tema';

/** Card branco da folha lavanda: raio 20, borda leve e sombra suave. Passar `p-N` troca o respiro padrão. */
export function Card({ className = '', style, ...resto }: ViewProps & { className?: string }) {
  // Duas classes `p-N` juntas não se resolvem pela ordem escrita: a padrão só entra quando não veio outra.
  const respiro = /(^|\s)p-[\d[]/.test(className) ? '' : 'p-4';
  return <View {...resto} style={[sombraSuave, style]} className={`rounded-card border border-line-light bg-white ${respiro} ${className}`} />;
}
