import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';

/** Campo com rótulo e mensagem de erro. Altura mínima de 44 px (alvo de toque). */
export function Campo({
  rotulo,
  erro,
  direita,
  ...props
}: TextInputProps & { rotulo: string; erro?: string | undefined; direita?: ReactNode }) {
  return (
    <View className="gap-1.5">
      <Text className="text-[14px] font-medium text-lav-suave">{rotulo}</Text>
      <View
        className={`min-h-touch flex-row items-center rounded-ctl border bg-surface-1 px-3 ${erro ? 'border-erro' : 'border-border-strong'}`}>
        <TextInput
          accessibilityLabel={rotulo}
          placeholderTextColor="#8a8fc4"
          className="min-h-touch flex-1 text-[16px] text-lav-clara"
          {...props}
        />
        {direita}
      </View>
      {erro ? (
        <Text accessibilityRole="alert" className="text-[13px] text-erro">
          {erro}
        </Text>
      ) : null}
    </View>
  );
}

export function Botao({
  titulo,
  onPress,
  carregando,
  variante = 'primario',
}: {
  titulo: string;
  onPress: () => void;
  carregando?: boolean;
  variante?: 'primario' | 'secundario';
}) {
  const primario = variante === 'primario';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!carregando, busy: !!carregando }}
      disabled={carregando}
      onPress={onPress}
      className={`min-h-touch items-center justify-center rounded-ctl px-4 active:opacity-80 ${
        primario ? 'bg-coral' : 'border border-border-strong bg-transparent'
      } ${carregando ? 'opacity-70' : ''}`}>
      {carregando ? (
        <ActivityIndicator color={primario ? '#0a0b1e' : '#eaedfe'} />
      ) : (
        <Text className={`text-[16px] font-semibold ${primario ? 'text-ink' : 'text-lav-clara'}`}>{titulo}</Text>
      )}
    </Pressable>
  );
}

export function Aviso({ texto, tom }: { texto: string; tom: 'erro' | 'sucesso' }) {
  return (
    <View
      accessibilityRole={tom === 'erro' ? 'alert' : 'text'}
      className={`rounded-ctl border px-3.5 py-2.5 ${tom === 'erro' ? 'border-erro/40 bg-erro/10' : 'border-sucesso/40 bg-sucesso/10'}`}>
      <Text className="text-[14px] leading-5 text-lav-clara">{texto}</Text>
    </View>
  );
}

export function LinkTexto({ texto, onPress }: { texto: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} className="min-h-touch items-center justify-center px-2">
      <Text className="text-[15px] text-lav-deco underline">{texto}</Text>
    </Pressable>
  );
}

export function Carregando() {
  return (
    <View accessibilityRole="progressbar" className="flex-1 items-center justify-center bg-base">
      <ActivityIndicator size="large" color="#a8a3e3" />
    </View>
  );
}

/** Opção em forma de pílula (tipo de negócio, empresa ativa). Alvo de toque de 44 px. */
export function Pilula({ texto, ativo, onPress }: { texto: string; ativo: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: ativo }}
      onPress={onPress}
      className={`min-h-touch justify-center rounded-full border px-4 ${ativo ? 'border-coral bg-coral/15' : 'border-border-strong'}`}>
      <Text className={`text-[15px] ${ativo ? 'font-semibold text-lav-clara' : 'text-lav-suave'}`}>{texto}</Text>
    </Pressable>
  );
}

export function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-[13px] font-semibold uppercase tracking-wide text-lav-suave/70">
        {titulo}
      </Text>
      {children}
    </View>
  );
}
