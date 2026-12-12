import { formatBRL, formatDate } from '@evo/core';
import { useProductSupplierPrices } from '@evo/data';
import { View } from 'react-native';

import { Card, Skeleton, Texto } from '@/ui/evo';

/** COM-04: o último custo pago a cada fornecedor por este produto. Só para quem vê custo. */
export function PrecoPorFornecedor({ produtoId }: { produtoId: string }) {
  const { data = [], isLoading, isError } = useProductSupplierPrices(produtoId);
  return (
    <Card className="gap-2">
      <Texto v="corpo" peso={600}>
        Preço por fornecedor
      </Texto>
      {isLoading ? (
        <Skeleton className="h-14 rounded-card" />
      ) : isError ? (
        <Texto v="legenda" cor="erroInk">
          Não deu para carregar os preços agora.
        </Texto>
      ) : data.length === 0 ? (
        <Texto v="legenda" cor="inkSoft">
          Ainda não há compras deste item. Quando você registrar uma compra, o preço de cada fornecedor aparece aqui.
        </Texto>
      ) : (
        data.map((s) => (
          <View key={s.supplierId ?? 'sem'} className="flex-row items-center justify-between gap-3">
            <View className="min-w-0 flex-1 gap-0.5">
              <Texto v="corpo" style={{ fontSize: 15 }} numberOfLines={1}>
                {s.supplierName}
              </Texto>
              <Texto v="legenda" cor="inkSoft">
                em {formatDate(s.lastAt)} · {s.purchases} compra{s.purchases > 1 ? 's' : ''}
                {s.lowestCostCents < s.lastCostCents ? ` · já pagou até ${formatBRL(s.lowestCostCents)}` : ''}
              </Texto>
            </View>
            <Texto v="dado" style={{ fontSize: 15 }}>
              {formatBRL(s.lastCostCents)}
            </Texto>
          </View>
        ))
      )}
    </Card>
  );
}
