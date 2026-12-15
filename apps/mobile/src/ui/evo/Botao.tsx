import type { ColorToken } from '@evo/ui-tokens';
import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { useCoresMarca } from '@/ui/marca/Marca';

import { Icone } from './Icone';
import { colors, sombra } from './tema';
import { Texto } from './Texto';

export type VarianteBotao = 'primario' | 'secundario' | 'fantasma' | 'perigo' | 'escuro';
export type TamanhoBotao = 'md' | 'lg' | 'icone';

const FUNDO: Record<VarianteBotao, string> = {
  // coral: só no botão principal da tela
  primario: 'bg-coral active:bg-coral-press',
  secundario: 'bg-indigo active:bg-border-strong',
  fantasma: 'bg-transparent active:bg-indigo/10',
  perigo: 'bg-erro-ink active:opacity-90',
  escuro: 'border border-line bg-surface-2 active:bg-surface-1',
};
const COR_TEXTO: Record<VarianteBotao, ColorToken> = {
  primario: 'ink',
  secundario: 'lavClara',
  fantasma: 'indigo',
  perigo: 'lavClara',
  escuro: 'lavClara',
};
const TAMANHO: Record<TamanhoBotao, string> = {
  md: 'h-12 rounded-dd gap-2 px-5',
  lg: 'h-14 rounded-btn gap-2.5 px-6',
  icone: 'h-12 w-12 rounded-dd',
};

export type BotaoProps = {
  /** Texto do botão. No tamanho `icone` vira o rótulo para leitor de tela. */
  titulo: string;
  onPress: () => void;
  variante?: VarianteBotao;
  tamanho?: TamanhoBotao;
  carregando?: boolean;
  desabilitado?: boolean;
  icone?: LucideIcon;
  /** Ocupa a largura toda da linha. */
  cheio?: boolean;
};

/** Botão do app (alturas de 48 e 56 px, acima do alvo mínimo de 44). */
export function Botao({ titulo, onPress, variante = 'primario', tamanho = 'md', carregando, desabilitado, icone, cheio }: BotaoProps) {
  const inativo = !!(carregando || desabilitado);
  const cor = COR_TEXTO[variante];
  // Marca própria (Deluxe): o botão secundário usa a cor da empresa; o principal continua coral.
  const marca = useCoresMarca();
  const naMarca = variante === 'secundario' && marca;
  const soIcone = tamanho === 'icone';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={soIcone ? titulo : undefined}
      // `busy` só quando carrega: com `busy: false` o TalkBack seguia lendo "ocupado" (D11).
      accessibilityState={carregando ? { disabled: inativo, busy: true } : { disabled: inativo }}
      disabled={inativo}
      onPress={onPress}
      style={naMarca ? { backgroundColor: marca.cor } : variante === 'primario' && !inativo ? sombra('coral') : undefined}
      className={`flex-row items-center justify-center ${TAMANHO[tamanho]} ${cheio ? 'self-stretch' : 'self-start'} ${inativo ? 'opacity-50' : ''} ${FUNDO[variante]}`}>
      {carregando ? (
        <ActivityIndicator color={naMarca ? marca.texto : colors[cor]} />
      ) : (
        <>
          {icone ? <Icone icone={icone} tamanho={20} cor={cor} {...(naMarca ? { corHex: marca.texto } : {})} /> : null}
          {soIcone ? null : (
            <Texto v="corpo" peso={500} cor={cor} style={{ fontSize: tamanho === 'lg' ? 16 : 15, ...(naMarca ? { color: marca.texto } : {}) }}>
              {titulo}
            </Texto>
          )}
        </>
      )}
    </Pressable>
  );
}

/** Linha com botões lado a lado, cada um dividindo o espaço. */
export function LinhaBotoes({ children }: { children: React.ReactNode }) {
  return <View className="flex-row items-center gap-3">{children}</View>;
}
