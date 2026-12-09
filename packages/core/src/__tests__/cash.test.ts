import { describe, expect, it } from 'vitest';
import { cashDifference, cashSummary } from '../cash';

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
  it('diferença', () => {
    expect(cashDifference(3000, 3500)).toBe(-500);
  });
});
