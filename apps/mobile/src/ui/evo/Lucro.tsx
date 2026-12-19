import { formatBRL, profitOf } from '@evo/core';
import { TrendingDown, TrendingUp } from 'lucide-react-native';
import { View } from 'react-native';

import { Icone } from './Icone';
import { Texto } from './Texto';

/** Lucro em reais e em % da venda (margem, ADR 0026). `empilhado` põe o % embaixo, para os cartões de total. */
export function Lucro({ vendidoCents, custoCents, empilhado }: { vendidoCents: number; custoCents: number; empilhado?: boolean }) {
  const { profitCents: centavos, percent } = profitOf(vendidoCents, custoCents);
  const perda = centavos < 0;
  const cor = perda ? 'erroInk' : 'sucessoInk';
  const pct = `${percent.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
  return (
    <View accessible accessibilityLabel={`${formatBRL(Math.abs(centavos))}, ${pct}, de ${perda ? 'prejuízo' : 'lucro'}`} className="flex-row items-center gap-1">
      <Icone icone={perda ? TrendingDown : TrendingUp} tamanho={14} cor={cor} />
      <View>
        <Texto v="dado" cor={cor} style={{ fontSize: empilhado ? 15 : 13 }}>
          {empilhado ? formatBRL(centavos) : `${formatBRL(centavos)} · ${pct}`}
        </Texto>
        {empilhado ? (
          <Texto v="dado" cor={cor} style={{ fontSize: 12, opacity: 0.8 }}>
            {pct}
          </Texto>
        ) : null}
      </View>
    </View>
  );
}
