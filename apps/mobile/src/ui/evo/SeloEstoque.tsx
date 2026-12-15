import { formatQuantity, stockStatus } from '@evo/core';
import type { Product } from '@evo/data';
import { View } from 'react-native';

import { Selo } from './Selo';
import { Texto } from './Texto';

/** Saldo com o aviso "Está acabando" / "Sem estoque". */
export function SeloEstoque({ p }: { p: Pick<Product, 'trackStock' | 'stock' | 'minStock' | 'unit'> }) {
  if (!p.trackStock) return null;
  const s = stockStatus(p.stock, p.minStock);
  return (
    <View className="items-end gap-1">
      <Texto v="dado" peso={500} cor={s === 'out' ? 'erroInk' : 'ink'} style={{ fontSize: 14 }}>
        {formatQuantity(p.stock, p.unit)}
      </Texto>
      {s === 'low' ? <Selo texto="Está acabando" tom="aviso" /> : s === 'out' ? <Selo texto="Sem estoque" tom="erro" /> : null}
    </View>
  );
}

/** Barra do saldo em relação ao mínimo (cheia a partir de 2× o mínimo). Só aparece se há mínimo definido. */
export function BarraEstoque({ p }: { p: Pick<Product, 'trackStock' | 'stock' | 'minStock'> }) {
  if (!p.trackStock || p.minStock <= 0) return null;
  const s = stockStatus(p.stock, p.minStock);
  const parte = Math.max(0.04, Math.min(1, p.stock / (p.minStock * 2)));
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" className="h-1.5 overflow-hidden rounded-full bg-indigo/10">
      <View style={{ width: `${parte * 100}%` }} className={`h-full rounded-full ${s === 'ok' ? 'bg-sucesso-ink' : s === 'low' ? 'bg-aviso-ink' : 'bg-erro-ink'}`} />
    </View>
  );
}
