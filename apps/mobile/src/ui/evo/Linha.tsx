import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icone } from './Icone';
import { sombraSuave } from './tema';
import { Texto } from './Texto';

/** Linha de lista em cartão branco: algo à esquerda, título e detalhe, algo à direita. Toque abre o detalhe. */
export function Linha({
  titulo,
  detalhe,
  esquerda,
  direita,
  onPress,
  apagado,
  rotulo,
}: {
  titulo: string;
  detalhe?: ReactNode;
  esquerda?: ReactNode;
  direita?: ReactNode;
  onPress?: () => void;
  apagado?: boolean;
  rotulo?: string;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={rotulo}
      onPress={onPress}
      disabled={!onPress}
      style={sombraSuave}
      className={`min-h-[64px] flex-row items-center gap-3 rounded-card border border-line-light bg-white px-4 py-3 active:bg-lav-clara ${apagado ? 'opacity-60' : ''}`}>
      {esquerda}
      <View className="min-w-0 flex-1 gap-0.5">
        <Texto v="corpo" peso={500} numberOfLines={1}>
          {titulo}
        </Texto>
        {typeof detalhe === 'string' ? (
          <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
            {detalhe}
          </Texto>
        ) : (
          detalhe
        )}
      </View>
      {direita}
      {onPress ? <Icone icone={ChevronRight} tamanho={18} cor="lavDeco" /> : null}
    </Pressable>
  );
}
