import { Search, X } from 'lucide-react-native';
import { Pressable, TextInput, View } from 'react-native';

import { familia } from './fontes';
import { Icone } from './Icone';
import { colors } from './tema';

/** Campo de busca da folha lavanda (48 px). Mostra o "x" para limpar quando há texto. */
export function Busca({ valor, onChange, dica }: { valor: string; onChange: (v: string) => void; dica: string }) {
  return (
    <View className="min-h-12 flex-row items-center gap-2 rounded-dd border border-line-light-hover bg-white pl-3.5 pr-1">
      <Icone icone={Search} tamanho={18} cor="inkSoft" />
      <TextInput
        accessibilityLabel={dica}
        placeholder={dica}
        placeholderTextColor="rgba(74, 79, 125, 0.6)"
        selectionColor={colors.brand}
        value={valor}
        onChangeText={onChange}
        autoCorrect={false}
        returnKeyType="search"
        style={{ flex: 1, minHeight: 48, paddingVertical: 10, fontSize: 16, fontFamily: familia(400, false), color: colors.ink }}
      />
      {valor ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Limpar busca" onPress={() => onChange('')} className="h-11 w-11 items-center justify-center">
          <Icone icone={X} tamanho={18} cor="inkSoft" />
        </Pressable>
      ) : null}
    </View>
  );
}
