import { formatQuantity, stockStatus } from '@evo/core';
import type { Product } from '@evo/data';
import { Text, View } from 'react-native';

import { Selo } from './kit';

/** Saldo com o aviso "Está acabando" / "Sem estoque". */
export function SeloEstoque({ p }: { p: Pick<Product, 'trackStock' | 'stock' | 'minStock' | 'unit'> }) {
  if (!p.trackStock) return null;
  const s = stockStatus(p.stock, p.minStock);
  return (
    <View className="items-end gap-1">
      <Text className={`text-[14px] ${s === 'out' ? 'text-erro' : 'text-lav-clara'}`}>{formatQuantity(p.stock, p.unit)}</Text>
      {s === 'low' ? <Selo texto="Está acabando" tom="aviso" /> : s === 'out' ? <Selo texto="Sem estoque" tom="erro" /> : null}
    </View>
  );
}
