import { useSetMyUnit, useUnitScope } from '@evo/data';
import { ScrollView, View } from 'react-native';

import { Chip, Texto } from '@/ui/evo';

/** Seletor de unidade (F4 T4): só aparece com mais de uma unidade. A venda registra a unidade escolhida. */
export function SeletorUnidade() {
  const escopo = useUnitScope();
  const trocar = useSetMyUnit();
  if (!escopo.multi) return null;
  return (
    <View className="gap-2">
      <Texto v="legenda" cor="inkSoft">
        Unidade {escopo.unitId ? '' : '(em “Todas”, a venda vai para a principal)'}
      </Texto>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip rotulo="Todas" ativo={escopo.unitId === null} onPress={() => trocar.mutate(null)} />
        {escopo.units.map((u) => (
          <Chip key={u.id} rotulo={u.name} ativo={escopo.unitId === u.id} onPress={() => trocar.mutate(u.id)} />
        ))}
      </ScrollView>
    </View>
  );
}
