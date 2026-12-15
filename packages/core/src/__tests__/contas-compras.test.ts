import { describe, expect, it } from 'vitest';

import { payableTotals, purchaseDebts } from '../payables';

const base = { supplierName: 'Atacadão', status: 'open', totalCents: 10_000, purchasedAt: '2026-12-01', dueDate: '2026-12-20', paidAt: null };

describe('purchaseDebts', () => {
  it('compra em aberto vira conta com vencimento e fornecedor', () => {
    expect(purchaseDebts([{ ...base, id: 'a', number: 7 }], '2026-12-13')).toEqual([
      { purchaseId: 'a', description: 'Compra #7', supplier: 'Atacadão', amountCents: 10_000, dueOn: '2026-12-20', paidAt: null },
    ]);
  });
  it('sem vencimento, vale a data da compra', () => {
    expect(purchaseDebts([{ ...base, id: 'a', number: 1, dueDate: null }], '2026-12-13')[0]?.dueOn).toBe('2026-12-01');
  });
  it('cancelada fica de fora; paga há mais de 30 dias também', () => {
    const lista = purchaseDebts(
      [
        { ...base, id: 'c', number: 1, status: 'canceled' },
        { ...base, id: 'v', number: 2, paidAt: '2026-10-01T12:00:00Z' },
        { ...base, id: 'r', number: 3, paidAt: '2026-12-10T12:00:00Z' },
      ],
      '2026-12-13',
    );
    expect(lista.map((d) => d.purchaseId)).toEqual(['r']);
  });
  it('soma nos totais junto com as contas', () => {
    const t = payableTotals([...purchaseDebts([{ ...base, id: 'a', number: 1, dueDate: '2026-12-10' }], '2026-12-13'), { amountCents: 500, dueOn: '2026-12-30', paidAt: null }], '2026-12-13');
    expect(t.openCents).toBe(10_500);
    expect(t.overdueCents).toBe(10_000);
  });
});
