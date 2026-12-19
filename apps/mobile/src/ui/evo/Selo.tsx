import type { ColorToken } from '@evo/ui-tokens';
import { View } from 'react-native';

import { Texto } from './Texto';

export type TomSelo = 'aviso' | 'erro' | 'sucesso' | 'neutro' | 'indigo' | 'info';

const ESTILO: Record<TomSelo, { fundo: string; cor: ColorToken }> = {
  aviso: { fundo: 'bg-aviso/25', cor: 'avisoInk' },
  erro: { fundo: 'bg-erro/15', cor: 'erroInk' },
  sucesso: { fundo: 'bg-sucesso/20', cor: 'sucessoInk' },
  neutro: { fundo: 'bg-indigo/10', cor: 'inkSoft' },
  indigo: { fundo: 'bg-indigo', cor: 'lavClara' },
  info: { fundo: 'bg-info/10', cor: 'infoInk' },
};

/** Etiqueta pequena de estado (Cancelada, Quitado, Em estoque...). */
export function Selo({ texto, tom = 'neutro' }: { texto: string; tom?: TomSelo }) {
  const e = ESTILO[tom];
  return (
    <View className={`self-start rounded-full px-2.5 py-0.5 ${e.fundo}`}>
      <Texto v="tag" cor={e.cor}>
        {texto}
      </Texto>
    </View>
  );
}
