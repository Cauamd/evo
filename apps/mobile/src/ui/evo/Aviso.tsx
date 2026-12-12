import type { ColorToken } from '@evo/ui-tokens';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Texto } from './Texto';

export type TomAviso = 'erro' | 'sucesso' | 'aviso' | 'info';

const ESTILO: Record<TomAviso, { caixa: string; cor: ColorToken }> = {
  erro: { caixa: 'border-erro-ink/40 bg-erro/10', cor: 'erroInk' },
  sucesso: { caixa: 'border-sucesso-ink/40 bg-sucesso/15', cor: 'sucessoInk' },
  aviso: { caixa: 'border-aviso-ink/40 bg-aviso/20', cor: 'avisoInk' },
  info: { caixa: 'border-line-light-hover bg-white', cor: 'ink' },
};

/** Faixa de recado na folha lavanda. Erro é lido pelo leitor de tela como alerta. */
export function Aviso({ texto, tom, children }: { texto: string; tom: TomAviso; children?: ReactNode }) {
  const e = ESTILO[tom];
  return (
    <View accessibilityRole={tom === 'erro' ? 'alert' : 'text'} className={`gap-2 rounded-dd border px-4 py-3 ${e.caixa}`}>
      <Texto v="legenda" cor={e.cor} style={{ fontSize: 14, lineHeight: 20 }}>
        {texto}
      </Texto>
      {children}
    </View>
  );
}
