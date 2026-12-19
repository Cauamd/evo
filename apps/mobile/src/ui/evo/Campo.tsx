import { centsFromDigits, formatBRL } from '@evo/core';
import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { familia } from './fontes';
import { colors } from './tema';
import { Texto } from './Texto';

/** `claro` é o campo da folha lavanda (branco); `escuro` é o campo sobre a casca (menus e entrada). */
export type TomCampo = 'claro' | 'escuro';

type Props = Omit<TextInputProps, 'style'> & {
  rotulo: string;
  erro?: string | undefined;
  dica?: string;
  tom?: TomCampo;
  /** Algo fixo antes do texto (ex.: "R$"). */
  esquerda?: ReactNode;
  /** Algo fixo depois do texto (ex.: botão de mostrar a senha). */
  direita?: ReactNode;
  mono?: boolean;
  /** Para o formulário pôr o foco no campo com erro (React Hook Form: `field.ref`). */
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

/** Campo com rótulo, dica e erro em português. 48 px de altura mínima e fonte de 16 px (sem zoom no iPhone). */
export function Campo({ rotulo, erro, dica, tom = 'claro', esquerda, direita, mono, onFocus, onBlur, ref, ...props }: Props) {
  const [foco, setFoco] = useState(false);
  const claro = tom === 'claro';
  const borda = erro ? 'border-erro-ink' : foco ? 'border-lav-deco' : claro ? 'border-line-light-hover' : 'border-line';
  return (
    <View className="gap-1.5">
      <Texto v="corpo" peso={500} cor={claro ? 'ink' : 'lavClara'} style={{ fontSize: 14, lineHeight: 20 }}>
        {rotulo}
      </Texto>
      <View className={`min-h-12 flex-row items-center rounded-dd border px-3.5 ${claro ? 'bg-white' : 'bg-surface-1'} ${borda}`}>
        {esquerda ? <View className="mr-2">{esquerda}</View> : null}
        <TextInput
          ref={ref}
          accessibilityLabel={rotulo}
          placeholderTextColor={claro ? 'rgba(74, 79, 125, 0.6)' : 'rgba(198, 201, 231, 0.5)'}
          selectionColor={colors.brand}
          onFocus={(e) => {
            setFoco(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFoco(false);
            onBlur?.(e);
          }}
          {...props}
          // Altura mínima (não fixa): com a fonte do sistema grande, o texto cortava no alto (D17).
          style={{ flex: 1, minHeight: props.multiline ? 104 : 48, textAlignVertical: props.multiline ? 'top' : 'center', paddingVertical: 10, fontSize: 16, fontFamily: familia(400, !!mono), color: claro ? colors.ink : colors.lavClara }}
        />
        {direita}
      </View>
      {erro ? (
        <Texto accessibilityRole="alert" v="legenda" cor={claro ? 'erroInk' : 'erro'}>
          {erro}
        </Texto>
      ) : dica ? (
        <Texto v="legenda" cor={claro ? 'inkSoft' : 'lavSuave'}>
          {dica}
        </Texto>
      ) : null}
    </View>
  );
}

type PropsMoeda = {
  rotulo: string;
  /** Valor em centavos. */
  valor: number;
  onChange: (cents: number) => void;
  erro?: string | undefined;
  tom?: TomCampo;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

/** Valor em reais digitado como na maquininha: cada número entra pela direita. Guarda centavos. */
export function CampoMoeda({ rotulo, valor, onChange, erro, tom = 'claro', ref }: PropsMoeda) {
  const texto = valor ? formatBRL(valor).replace(/^R\$\s?/, '') : '';
  return (
    <Campo
      ref={ref}
      rotulo={rotulo}
      erro={erro}
      tom={tom}
      mono
      keyboardType="number-pad"
      placeholder="0,00"
      // Já preenchido (ex.: custo da compra): tocar seleciona tudo, e digitar troca o valor em vez de somar dígitos (D16).
      selectTextOnFocus
      value={texto}
      onChangeText={(t) => onChange(centsFromDigits(t))}
      esquerda={
        <Texto v="dado" cor={tom === 'claro' ? 'inkSoft' : 'lavSuave'} style={{ fontSize: 15 }}>
          R$
        </Texto>
      }
    />
  );
}
