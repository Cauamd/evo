import { describe, expect, it } from 'vitest';
import { saleDiscountWarning, stockProfitPotential } from '../index';

describe('lucro potencial do estoque', () => {
  it('vendendo abaixo do custo mostra o prejuízo, não zero', () => {
    // 10 un., custo R$ 17,00 e preço R$ 10,00: perde R$ 7,00 em cada uma
    expect(stockProfitPotential(10, 1000, 1700)).toBe(-7000);
    expect(stockProfitPotential(10, 2500, 1000)).toBe(15000);
    expect(stockProfitPotential(-3, 2500, 1000)).toBe(0);
  });
});

describe('aviso de desconto na venda', () => {
  const linhas = [
    { quantity: 1, unitPriceCents: 3000 },
    { quantity: 2, unitPriceCents: 1000, discountCents: 2500 },
  ];
  it('desconto maior que o item aponta a linha', () => {
    expect(saleDiscountWarning({ lines: linhas })).toBe('Item 2: O desconto do item é maior que o valor dele.');
  });
  it('desconto no total maior que a venda avisa', () => {
    expect(saleDiscountWarning({ lines: [{ quantity: 1, unitPriceCents: 3000 }], discountCents: 3500 })).toBe('O desconto é maior que o total da venda.');
  });
  it('venda normal não tem aviso', () => {
    expect(saleDiscountWarning({ lines: [{ quantity: 1, unitPriceCents: 3000, discountCents: 500 }], discountCents: 1000 })).toBeNull();
    expect(saleDiscountWarning({ lines: [] })).toBeNull();
  });
});
