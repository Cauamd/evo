import { describe, expect, it } from 'vitest';
import { daysUntil, payableDueText, payableStatus, payableTotals } from '../payables';

const hoje = '2026-12-10';

describe('contas a pagar', () => {
  it('situação pela data de vencimento', () => {
    expect(payableStatus({ amountCents: 1, dueOn: '2026-12-09', paidAt: null }, hoje)).toBe('overdue');
    expect(payableStatus({ amountCents: 1, dueOn: '2026-12-10', paidAt: null }, hoje)).toBe('due_soon');
    expect(payableStatus({ amountCents: 1, dueOn: '2026-12-13', paidAt: null }, hoje)).toBe('due_soon');
    expect(payableStatus({ amountCents: 1, dueOn: '2026-12-14', paidAt: null }, hoje)).toBe('open');
    expect(payableStatus({ amountCents: 1, dueOn: '2026-01-01', paidAt: '2026-12-01T00:00:00Z' }, hoje)).toBe('paid');
  });
  it('dias até o vencimento atravessam o fim do mês', () => {
    expect(daysUntil('2027-01-02', '2026-12-30')).toBe(3);
  });
  it('totais separam pago, aberto e atrasado', () => {
    const t = payableTotals(
      [
        { amountCents: 1000, dueOn: '2026-12-01', paidAt: null },
        { amountCents: 500, dueOn: '2026-12-11', paidAt: null },
        { amountCents: 300, dueOn: '2026-12-30', paidAt: null },
        { amountCents: 200, dueOn: '2026-12-01', paidAt: '2026-12-02T00:00:00Z' },
      ],
      hoje,
    );
    expect(t).toEqual({ openCents: 1800, overdueCents: 1000, dueSoonCents: 500, paidCents: 200 });
  });
  it('texto do vencimento', () => {
    expect(payableDueText('2026-12-10', hoje)).toBe('vence hoje');
    expect(payableDueText('2026-12-15', hoje)).toBe('vence em 5 dias');
    expect(payableDueText('2026-12-07', hoje)).toBe('venceu há 3 dias');
  });
});
