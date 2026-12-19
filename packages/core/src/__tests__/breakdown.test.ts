import { describe, expect, it } from 'vitest';

import { parsePurchasesBreakdown, parseSalesBreakdown, periodKeys } from '../breakdown';

describe('detalhe dos relatórios', () => {
  it('sem permissão de custo, o custo vem nulo e não zero', () => {
    const r = parseSalesBreakdown({ total_cents: 100, cost_cents: null, items: [{ id: 'a', sale_id: 'b', number: 1, sold_at: 'x', product_name: 'Boné', quantity: '1.5', unit_price_cents: 100, total_cents: 100, cost_cents: null }] });
    expect(r.costCents).toBeNull();
    expect(r.items[0]).toMatchObject({ quantity: 1.5, costCents: null, customerName: null, unit: 'un' });
  });
  it('resposta vazia vira listas vazias', () => {
    expect(parseSalesBreakdown(null).byPeriod).toEqual([]);
    expect(parsePurchasesBreakdown(undefined).rows).toEqual([]);
  });
  it('lista dias e meses sem pular nenhum', () => {
    expect(periodKeys('2026-12-30', '2027-01-02', 'day')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(periodKeys('2026-11-19', '2027-01-02', 'month')).toEqual(['2026-11-01', '2026-12-01', '2027-01-01']);
  });
});
