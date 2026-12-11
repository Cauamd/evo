import { View, type ViewProps } from 'react-native';

import { sombraSuave } from './tema';

/** Card branco da folha lavanda: raio 20, borda leve e sombra suave. */
export function Card({ className = '', style, ...resto }: ViewProps & { className?: string }) {
  return <View {...resto} style={[sombraSuave, style]} className={`rounded-card border border-line-light bg-white p-4 ${className}`} />;
}
