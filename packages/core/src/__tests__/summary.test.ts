import { describe, expect, it } from 'vitest';
import { deltaPercent, groupFor, parseDashboardMetrics, parseSalesSummary, periodRange } from '../summary';

describe('períodos do resumo', () => {
  const hoje = new Date(2026, 10, 18); // 18/11/2026
  it('atalhos', () => {
    expect(periodRange('today', hoje)).toEqual({ from: '2026-11-18', to: '2026-11-18' });
    expect(periodRange('month', hoje)).toEqual({ from: '2026-11-01', to: '2026-11-18' });
    expect(periodRange('3m', hoje)).toEqual({ from: '2026-09-01', to: '2026-11-18' });
    expect(periodRange('year', hoje)).toEqual({ from: '2026-01-01', to: '2026-11-18' });
  });
  it('agrupa por dia ou mês', () => {
    expect(groupFor('2026-11-01', '2026-11-30')).toBe('day');
    expect(groupFor('2026-01-01', '2026-11-30')).toBe('month');
  });
  it('variação sem base não compara', () => {
    expect(deltaPercent(100, 0)).toBeNull();
    expect(deltaPercent(150, 100)).toBe(50);
    expect(deltaPercent(50, 100)).toBe(-50);
  });
});

describe('leitura do resumo', () => {
  it('converte o json do banco', () => {
    const s = parseSalesSummary({ from: '2026-11-01', to: '2026-11-30', total_cents: '18500', count: 3, canceled_count: 1, average_cents: 6167, received_cents: 14000, upfront_cents: 11500, fiado_received_cents: 2500, fiado_open_cents: 4500, cost_cents: null, profit_cents: null, by_method: [{ method: 'pix', amount_cents: 7000 }], by_period: [{ period: '2026-11-10', total_cents: 11500, count: 2 }], top_products: [{ product_id: 'p', name: 'Caneca', quantity: 4, total_cents: 14000 }] });
    expect(s.totalCents).toBe(18500);
    expect(s.profitCents).toBeNull();
    expect(s.byMethod[0]).toEqual({ method: 'pix', amountCents: 7000 });
    expect(s.topProducts[0]?.quantity).toBe(4);
  });
  it('dashboard mantém só 5 mais vendidos e 12 meses', () => {
    const top = Array.from({ length: 8 }, (_, i) => ({ product_id: `p${i}`, name: `P${i}`, quantity: 1, total_cents: 1 }));
    const d = parseDashboardMetrics({ year: 2026, month: 11, month_total_cents: 10, month_count: 1, month_by_day: [], prev_total_cents: 5, year_total_cents: 10, year_by_month: new Array(12).fill(1), top_products: top, receivable_cents: 0, low_stock_count: null });
    expect(d.topProducts).toHaveLength(5);
    expect(d.yearByMonth).toHaveLength(12);
    expect(d.lowStockCount).toBeNull();
  });
});
