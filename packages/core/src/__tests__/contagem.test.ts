import { describe, expect, it } from 'vitest';

import { stockCountDiffText, stockCountDiffs } from '../catalog';

const produtos = [
  { id: 'a', name: 'Camiseta', unit: 'un', stock: 11 },
  { id: 'b', name: 'Arroz', unit: 'kg', stock: 10 },
  { id: 'c', name: 'Boné', unit: 'un', stock: 4 },
];

describe('contagem de estoque', () => {
  it('lista só o que difere do sistema', () => {
    const d = stockCountDiffs(produtos, { a: 10, b: 10, c: 6 });
    expect(d.map((x) => [x.productId, x.diff])).toEqual([
      ['a', -1],
      ['c', 2],
    ]);
  });
  it('ignora o que não foi contado ou é inválido', () => {
    expect(stockCountDiffs(produtos, { a: Number.NaN, b: -1 })).toEqual([]);
  });
  it('não cria diferença de arredondamento', () => {
    expect(stockCountDiffs([{ id: 'b', name: 'Arroz', unit: 'kg', stock: 0.3 }], { b: 0.1 + 0.2 })).toEqual([]);
  });
  it('texto da confirmação', () => {
    const [d] = stockCountDiffs(produtos, { a: 10 });
    expect(stockCountDiffText(d!)).toBe('Camiseta: 11 un. → 10 un. (−1 un.)');
    const [k] = stockCountDiffs(produtos, { b: 10.5 });
    expect(stockCountDiffText(k!)).toBe('Arroz: 10 kg → 10,5 kg (+0,5 kg)');
  });
});
