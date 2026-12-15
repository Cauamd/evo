import { Pressable, ScrollView, View } from 'react-native';

import { Texto } from './Texto';

/** Chip de escolha (filtro, forma de pagamento): 44 px de altura, ativo em índigo. */
export function Chip({ rotulo, ativo, onPress, contagem }: { rotulo: string; ativo: boolean; onPress: () => void; contagem?: number }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: ativo }}
      onPress={onPress}
      className={`min-h-11 flex-row items-center gap-1.5 rounded-full border px-4 ${ativo ? 'border-indigo bg-indigo' : 'border-line-light-hover bg-white'}`}>
      <Texto v="corpo" peso={500} cor={ativo ? 'lavClara' : 'indigo'} style={{ fontSize: 14 }}>
        {rotulo}
      </Texto>
      {contagem !== undefined ? (
        <Texto v="dado" cor={ativo ? 'lavSuave' : 'inkSoft'} style={{ fontSize: 12, lineHeight: 16 }}>
          {contagem}
        </Texto>
      ) : null}
    </Pressable>
  );
}

export type OpcaoChip<T extends string> = { id: T; rotulo: string; contagem?: number };

/** Chips em uma linha que rola para o lado (rolagem horizontal de propósito, como no protótipo). */
export function Chips<T extends string>({
  valor,
  onChange,
  opcoes,
  rotulo,
  quebrar,
}: {
  valor: T;
  onChange: (v: T) => void;
  opcoes: OpcaoChip<T>[];
  rotulo: string;
  /** Poucas opções: quebra a linha em vez de rolar (o último chip não fica cortado na borda). */
  quebrar?: boolean;
}) {
  if (quebrar)
    return (
      <View accessibilityRole="radiogroup" accessibilityLabel={rotulo} className="flex-row flex-wrap gap-2">
        {opcoes.map((o) => (
          <Chip key={o.id} rotulo={o.rotulo} contagem={o.contagem} ativo={o.id === valor} onPress={() => onChange(o.id)} />
        ))}
      </View>
    );
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={rotulo}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4" contentContainerClassName="gap-2 px-4 pb-1">
        {opcoes.map((o) => (
          <Chip key={o.id} rotulo={o.rotulo} contagem={o.contagem} ativo={o.id === valor} onPress={() => onChange(o.id)} />
        ))}
      </ScrollView>
    </View>
  );
}
