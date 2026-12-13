import { Minus, Plus } from 'lucide-react-native';
import { Pressable, TextInput, View } from 'react-native';

import { familia } from './fontes';
import { Icone } from './Icone';
import { colors } from './tema';

/**
 * Quantidade com − e +, alvos de 48 px e campo numérico no meio. `valor` pode ser NaN enquanto a pessoa apaga
 * o número para digitar outro; ao sair do campo volta para o mínimo.
 */
export function Stepper({
  valor,
  onChange,
  rotulo,
  min = 0,
  max = 99999,
  invalido,
}: {
  valor: number;
  onChange: (v: number) => void;
  rotulo: string;
  min?: number;
  max?: number;
  invalido?: boolean;
}) {
  const ajusta = (v: number) => onChange(Math.min(max, Math.max(min, Number.isFinite(v) ? Math.round(v) : min)));
  const atual = Number.isNaN(valor) ? min : valor;
  return (
    <View className={`h-12 flex-row items-stretch overflow-hidden rounded-dd border bg-white ${invalido ? 'border-erro-ink' : 'border-line-light-hover'}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Diminuir a ${rotulo}`}
        disabled={atual <= min}
        onPress={() => ajusta(atual - 1)}
        className={`w-12 items-center justify-center active:bg-lav-clara ${atual <= min ? 'opacity-30' : ''}`}>
        <Icone icone={Minus} tamanho={20} cor="indigo" espessura={2} />
      </Pressable>
      <TextInput
        accessibilityLabel={rotulo}
        keyboardType="number-pad"
        value={Number.isNaN(valor) ? '' : String(valor)}
        onChangeText={(t) => {
          const n = Number.parseInt(t.replace(/\D/g, ''), 10);
          onChange(Number.isNaN(n) ? Number.NaN : Math.min(max, n));
        }}
        onBlur={() => ajusta(atual)}
        className="flex-1 border-x border-line-light text-center"
        // Largura mínima: numa linha com justify-between o Stepper encolhia até o número sumir (B6).
        style={{ minWidth: 56, fontSize: 16, fontFamily: familia(400, true), color: colors.ink }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Aumentar a ${rotulo}`}
        disabled={atual >= max}
        onPress={() => ajusta(atual + 1)}
        className={`w-12 items-center justify-center active:bg-lav-clara ${atual >= max ? 'opacity-30' : ''}`}>
        <Icone icone={Plus} tamanho={20} cor="indigo" espessura={2} />
      </Pressable>
    </View>
  );
}
