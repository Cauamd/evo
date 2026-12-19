import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Children, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icone, Texto, TituloSecao } from '@/ui/evo';

/** Grupo de linhas das Configurações: título e um cartão branco com divisórias. */
export function GrupoAjustes({ titulo, acao, children }: { titulo: string; acao?: ReactNode; children: ReactNode }) {
  const itens = Children.toArray(children);
  if (!itens.length) return null;
  return (
    <View>
      <TituloSecao acao={acao}>{titulo}</TituloSecao>
      <View className="overflow-hidden rounded-card border border-line-light bg-white">
        {itens.map((f, i) => (
          <View key={i} className={i ? 'border-t border-line-light' : ''}>
            {f}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Linha das Configurações: ícone, nome, dica e o que fica à direita (seta, quando abre algo). */
export function LinhaAjuste({ icone, rotulo, dica, onPress, perigo, direita, desabilitado }: { icone: LucideIcon; rotulo: string; dica?: string | undefined; onPress?: () => void; perigo?: boolean; direita?: ReactNode; desabilitado?: boolean }) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={dica ? `${rotulo}. ${dica}` : rotulo}
      accessibilityState={{ disabled: !!desabilitado }}
      disabled={!onPress || !!desabilitado}
      onPress={onPress}
      className={`min-h-14 flex-row items-center gap-3 px-4 py-2.5 active:bg-lav-clara ${desabilitado ? 'opacity-50' : ''}`}>
      <View className={`h-9 w-9 items-center justify-center rounded-[10px] ${perigo ? 'bg-erro/10' : 'bg-lav-clara'}`}>
        <Icone icone={icone} tamanho={20} cor={perigo ? 'erroInk' : 'indigo'} />
      </View>
      <View className="min-w-0 flex-1">
        <Texto v="corpo" cor={perigo ? 'erroInk' : 'ink'} style={{ fontSize: 15 }}>
          {rotulo}
        </Texto>
        {dica ? (
          <Texto v="legenda" cor="inkSoft">
            {dica}
          </Texto>
        ) : null}
      </View>
      {direita ?? (onPress ? <Icone icone={ChevronRight} tamanho={18} cor="inkSoft" /> : null)}
    </Pressable>
  );
}
