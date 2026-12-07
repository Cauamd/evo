import { Ionicons } from '@expo/vector-icons';
import { centsFromDigits, formatBRL } from '@evo/core';
import { useRouter } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Icone = ComponentProps<typeof Ionicons>['name'];

/** Tela padrão: topo com voltar, título e uma ação à direita. */
export function Tela({
  titulo,
  voltar = true,
  acao,
  children,
}: {
  titulo: string;
  voltar?: boolean;
  acao?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} className="flex-1 bg-base">
      <View className="min-h-touch flex-row items-center gap-2 px-3 py-2">
        {voltar ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            className="h-11 w-11 items-center justify-center rounded-full active:bg-surface-2">
            <Ionicons name="chevron-back" size={24} color="#eaedfe" />
          </Pressable>
        ) : (
          <View className="w-2" />
        )}
        <Text accessibilityRole="header" numberOfLines={1} className="flex-1 text-[22px] font-bold text-lav-clara">
          {titulo}
        </Text>
        {acao}
      </View>
      {children}
    </SafeAreaView>
  );
}

export function BotaoIcone({ icone, rotulo, onPress }: { icone: Icone; rotulo: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-full bg-coral active:opacity-80">
      <Ionicons name={icone} size={22} color="#0a0b1e" />
    </Pressable>
  );
}

export function Busca({ valor, onChange, dica }: { valor: string; onChange: (v: string) => void; dica: string }) {
  return (
    <View className="mx-4 mb-3 min-h-touch flex-row items-center gap-2 rounded-ctl border border-border-strong bg-surface-1 px-3">
      <Ionicons name="search" size={18} color="#c6c9e7" />
      <TextInput
        accessibilityLabel={dica}
        placeholder={dica}
        placeholderTextColor="#8a8fc4"
        value={valor}
        onChangeText={onChange}
        autoCorrect={false}
        className="min-h-touch flex-1 text-[16px] text-lav-clara"
      />
      {valor ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Limpar busca" onPress={() => onChange('')} className="h-11 w-11 items-center justify-center">
          <Ionicons name="close-circle" size={18} color="#c6c9e7" />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Linha de lista tocável, com título, detalhe e algo à direita. */
export function Item({
  titulo,
  detalhe,
  direita,
  onPress,
  apagado,
}: {
  titulo: string;
  detalhe?: ReactNode;
  direita?: ReactNode;
  onPress?: () => void;
  apagado?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      onPress={onPress}
      disabled={!onPress}
      className={`min-h-[60px] flex-row items-center gap-3 border-b border-border-strong/60 px-4 py-3 active:bg-surface-1 ${apagado ? 'opacity-60' : ''}`}>
      <View className="flex-1 gap-0.5">
        <Text numberOfLines={1} className="text-[16px] text-lav-clara">
          {titulo}
        </Text>
        {typeof detalhe === 'string' ? (
          <Text numberOfLines={1} className="text-[13px] text-lav-suave">
            {detalhe}
          </Text>
        ) : (
          detalhe
        )}
      </View>
      {direita}
      {onPress ? <Ionicons name="chevron-forward" size={18} color="#4a4f7d" /> : null}
    </Pressable>
  );
}

export function Selo({ texto, tom }: { texto: string; tom: 'aviso' | 'erro' | 'sucesso' | 'neutro' }) {
  const cor = {
    aviso: 'bg-aviso/20 text-aviso',
    erro: 'bg-erro/15 text-erro',
    sucesso: 'bg-sucesso/15 text-sucesso',
    neutro: 'bg-surface-2 text-lav-suave',
  }[tom];
  return <Text className={`overflow-hidden rounded-tag px-2 py-0.5 text-[12px] font-semibold ${cor}`}>{texto}</Text>;
}

export function Vazio({ titulo, texto, acao }: { titulo: string; texto: string; acao?: ReactNode }) {
  return (
    <View className="items-center gap-2 px-8 py-16">
      <Text className="text-center text-[18px] font-semibold text-lav-clara">{titulo}</Text>
      <Text className="text-center text-[15px] leading-6 text-lav-suave">{texto}</Text>
      {acao ? <View className="mt-3 w-full">{acao}</View> : null}
    </View>
  );
}

export function ErroCarregar({ texto, onTentar }: { texto: string; onTentar: () => void }) {
  return (
    <View className="items-center gap-3 px-8 py-16">
      <Text accessibilityRole="alert" className="text-center text-[16px] text-lav-clara">
        {texto}
      </Text>
      <Pressable accessibilityRole="button" onPress={onTentar} className="min-h-touch justify-center px-4">
        <Text className="text-[15px] text-lav-deco underline">Tentar de novo</Text>
      </Pressable>
    </View>
  );
}

/** Chip de escolha (filtro, forma de pagamento). */
export function Chip({ texto, ativo, onPress }: { texto: string; ativo: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: ativo }}
      onPress={onPress}
      className={`min-h-touch justify-center rounded-full border px-4 ${ativo ? 'border-coral bg-coral' : 'border-border-strong bg-surface-1'}`}>
      <Text className={`text-[15px] ${ativo ? 'font-semibold text-ink' : 'text-lav-clara'}`}>{texto}</Text>
    </Pressable>
  );
}

/** Valor em centavos digitado como na maquininha: cada número entra pela direita. */
export function CampoValor({
  rotulo,
  valor,
  onChange,
  erro,
}: {
  rotulo: string;
  valor: number;
  onChange: (cents: number) => void;
  erro?: string | undefined;
}) {
  return (
    <View className="gap-1.5">
      <Text className="text-[14px] font-medium text-lav-suave">{rotulo}</Text>
      <TextInput
        accessibilityLabel={rotulo}
        keyboardType="number-pad"
        value={formatBRL(valor)}
        onChangeText={(t) => onChange(centsFromDigits(t))}
        className={`min-h-touch rounded-ctl border bg-surface-1 px-3 text-[18px] text-lav-clara ${erro ? 'border-erro' : 'border-border-strong'}`}
      />
      {erro ? (
        <Text accessibilityRole="alert" className="text-[13px] text-erro">
          {erro}
        </Text>
      ) : null}
    </View>
  );
}

export function Interruptor({ rotulo, dica, valor, onChange }: { rotulo: string; dica?: string; valor: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: valor }}
      onPress={() => onChange(!valor)}
      className="min-h-touch flex-row items-center gap-3 py-1">
      <View className="flex-1">
        <Text className="text-[16px] text-lav-clara">{rotulo}</Text>
        {dica ? <Text className="text-[13px] text-lav-suave">{dica}</Text> : null}
      </View>
      <View className={`h-7 w-12 justify-center rounded-full px-1 ${valor ? 'items-end bg-coral' : 'items-start bg-surface-2'}`}>
        <View className="h-5 w-5 rounded-full bg-lav-clara" />
      </View>
    </Pressable>
  );
}

/** Campo de texto simples já no visual do app (para quem não usa o Campo com rótulo). */
export function Entrada(props: TextInputProps) {
  return <TextInput placeholderTextColor="#8a8fc4" className="min-h-touch rounded-ctl border border-border-strong bg-surface-1 px-3 text-[16px] text-lav-clara" {...props} />;
}

export function Rodape({ children }: { children: ReactNode }) {
  return <SafeAreaView edges={['bottom']} className="gap-3 border-t border-border-strong bg-surface-1 px-4 pt-3">{children}</SafeAreaView>;
}
