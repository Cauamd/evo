import { View } from 'react-native';

import { Texto } from './Texto';

export function iniciaisDe(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const a = partes[0]?.[0] ?? '?';
  const b = partes.length > 1 ? (partes[partes.length - 1]?.[0] ?? '') : '';
  return (a + b).toUpperCase();
}

/** Círculo com as iniciais (cliente, funcionário). */
export function Avatar({ nome, tamanho = 44 }: { nome: string; tamanho?: number }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: tamanho, height: tamanho, borderRadius: tamanho / 2 }} className="items-center justify-center bg-indigo/10">
      <Texto v="corpo" peso={600} cor="indigo" style={{ fontSize: tamanho * 0.36, lineHeight: tamanho * 0.45 }}>
        {iniciaisDe(nome)}
      </Texto>
    </View>
  );
}
