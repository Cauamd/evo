import { describe, expect, it } from 'vitest';
import { CASH_KIND_LABEL, cashDifference, cashSummary, withdrawalLimitMessage } from '../cash';

describe('caixa', () => {
  const entries = [
    { kind: 'sale', method: 'cash', amountCents: 7000 },
    { kind: 'sale', method: 'pix', amountCents: 3500 },
    { kind: 'withdrawal', method: 'cash', amountCents: 2000 },
    { kind: 'deposit', method: 'cash', amountCents: 500 },
    { kind: 'refund', method: 'cash', amountCents: 7000 },
  ] as const;
  it('gaveta: abertura + dinheiro das vendas + suprimento − sangria − estorno em dinheiro', () => {
    const s = cashSummary(5000, [...entries]);
    expect(s.expectedCashCents).toBe(3500);
  });
  it('pix fica fora da gaveta mas entra no total', () => {
    const s = cashSummary(5000, [...entries]);
    expect(s.byMethod).toEqual({ cash: 0, pix: 3500, card: 0 });
    expect(s.netTotalCents).toBe(5000 + 7000 + 3500 - 2000 + 500 - 7000);
  });
  it('fiado recebido em dinheiro entra na gaveta; em Pix só no total', () => {
    const s = cashSummary(5000, [
      { kind: 'receivable', method: 'cash', amountCents: 5000 },
      { kind: 'receivable', method: 'pix', amountCents: 1000 },
    ]);
    expect(s.receivablesCents).toBe(6000);
    expect(s.expectedCashCents).toBe(10000);
    expect(s.byMethod).toEqual({ cash: 5000, pix: 1000, card: 0 });
    expect(CASH_KIND_LABEL.receivable).toBe('Fiado recebido');
  });
  it('diferença', () => {
    expect(cashDifference(3000, 3500)).toBe(-500);
  });
});

describe('texto do fechamento', () => {
  it('fala em faltou, sobrou ou bateu', async () => {
    const { cashDifferenceText } = await import('../cash');
    expect(cashDifferenceText(-500)).toMatch(/^Faltaram R\$\s5,00$/);
    expect(cashDifferenceText(200)).toMatch(/^Sobraram R\$\s2,00$/);
    expect(cashDifferenceText(0)).toBe('Bateu certinho');
  });

  it('sangria: não passa do dinheiro na gaveta', () => {
    expect(withdrawalLimitMessage(5000, 50000)).toMatch(/^Só tem R\$\s?50,00 na gaveta/);
    expect(withdrawalLimitMessage(5000, 5000)).toBeNull();
    expect(withdrawalLimitMessage(5000, 4999)).toBeNull();
    // gaveta negativa (dado antigo): trata como zero
    expect(withdrawalLimitMessage(-45000, 100)).toMatch(/^Só tem R\$\s?0,00 na gaveta/);
  });
});
