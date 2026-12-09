import { describe, expect, it } from 'vitest';
import {
  checkRecipe,
  parseVariant,
  recipeCost,
  supplyUsage,
  variantKey,
  variantLabel,
  variantName,
  variantSchema,
} from '../recipes';

describe('variações', () => {
  it('nome e rótulo', () => {
    expect(variantLabel({ tamanho: 'M', cor: 'Azul' })).toBe('M · Azul');
    expect(variantLabel({ cor: 'Azul' })).toBe('Azul');
    expect(variantLabel(null)).toBe('');
    expect(variantName(' Camiseta ', { tamanho: 'G' })).toBe('Camiseta · G');
  });

  it('chave ignora caixa e espaços', () => {
    expect(variantKey({ tamanho: ' m ', cor: 'AZUL' })).toBe(variantKey({ tamanho: 'M', cor: 'azul' }));
    expect(variantKey({ tamanho: 'M' })).not.toBe(variantKey({ cor: 'M' }));
  });

  it('valida tamanho ou cor', () => {
    expect(variantSchema.safeParse({ tamanho: '', cor: '' }).success).toBe(false);
    expect(variantSchema.safeParse({ tamanho: 'M' }).success).toBe(true);
    expect(variantSchema.safeParse({ cor: 'x'.repeat(31) }).success).toBe(false);
  });

  it('lê o jsonb do banco', () => {
    expect(parseVariant({ tamanho: 'M', cor: 'Azul' })).toEqual({ tamanho: 'M', cor: 'Azul' });
    expect(parseVariant({ tamanho: ' ' })).toBeNull();
    expect(parseVariant(null)).toBeNull();
    expect(parseVariant('M')).toBeNull();
  });
});

describe('ficha técnica', () => {
  it('custo da ficha', () => {
    // 0,8 kg × R$ 50,00 + 1 × R$ 2,00 = R$ 42,00
    expect(recipeCost([{ supplyId: 'a', quantity: 0.8, supplyCostCents: 5000 }, { supplyId: 'b', quantity: 1, supplyCostCents: 200 }])).toBe(4200);
    expect(recipeCost([])).toBe(0);
    expect(recipeCost([{ supplyId: 'a', quantity: 0.333, supplyCostCents: 100 }])).toBe(33); // arredonda no fim
  });

  it('baixa dos insumos', () => {
    expect(supplyUsage([{ supplyId: 'a', quantity: 0.8 }, { supplyId: 'b', quantity: 1 }], 2)).toEqual([
      { supplyId: 'a', quantity: 1.6 },
      { supplyId: 'b', quantity: 2 },
    ]);
    expect(supplyUsage([{ supplyId: 'a', quantity: 0.0004 }], 1)).toEqual([]); // abaixo de 3 casas some
  });

  it('confere a ficha', () => {
    expect(checkRecipe([])).toBeNull();
    expect(checkRecipe([{ supplyId: 'a', quantity: 1 }])).toBeNull();
    expect(checkRecipe([{ supplyId: '', quantity: 1 }])?.problem).toBe('empty');
    expect(checkRecipe([{ supplyId: 'a', quantity: 0 }])?.problem).toBe('quantity');
    expect(checkRecipe([{ supplyId: 'a', quantity: 0.0005 }])?.problem).toBe('quantity');
    expect(checkRecipe([{ supplyId: 'a', quantity: 1 }, { supplyId: 'a', quantity: 2 }])?.problem).toBe('duplicate');
  });
});
