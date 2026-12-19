import { describe, expect, it } from 'vitest';

import { buildDre, cashFlowDays, firstNegativeDay, monthBounds, negativeCashAlert, occurrences } from '../finance';

describe('recorrência das despesas', () => {
  it('mensal no dia 31 cai no último dia e volta para o 31', () => {
    expect(occurrences({ startsOn: '2026-01-31', recurrence: 'monthly' }, '2026-01-01', '2026-04-30')).toEqual([
      '2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30',
    ]);
  });
  it('semanal respeita o fim e o começo do período', () => {
    expect(occurrences({ startsOn: '2026-03-02', endsOn: '2026-03-20', recurrence: 'weekly' }, '2026-03-05', '2026-03-31')).toEqual(['2026-03-09', '2026-03-16']);
  });
  it('avulsa só no dia', () => {
    expect(occurrences({ startsOn: '2026-03-10', recurrence: 'none' }, '2026-03-01', '2026-03-31')).toEqual(['2026-03-10']);
    expect(occurrences({ startsOn: '2026-02-10', recurrence: 'none' }, '2026-03-01', '2026-03-31')).toEqual([]);
  });
});

describe('DRE', () => {
  it('margens e lucro líquido', () => {
    const d = buildDre({ salesCount: 2, grossCents: 10000, netCents: 9000, cogsCents: 4000, expenses: [{ category: 'Ocupação', amountCents: 1500 }] });
    expect(d.discountsCents).toBe(1000);
    expect(d.grossProfitCents).toBe(5000);
    expect(d.grossMargin).toBe(55.6);
    expect(d.netProfitCents).toBe(3500);
    expect(d.netMargin).toBe(38.9);
  });
  it('sem venda, margem zero', () => {
    expect(buildDre({ salesCount: 0, grossCents: 0, netCents: 0, cogsCents: 0, expenses: [] }).netMargin).toBe(0);
  });
});

describe('fluxo de caixa', () => {
  it('saldo dia a dia e primeiro dia negativo projetado', () => {
    const dias = cashFlowDays(
      [
        { date: '2026-03-01', amountCents: 5000, label: 'Vendas', projected: false },
        { date: '2026-03-03', amountCents: -9000, label: 'Aluguel', projected: true },
        { date: '2026-03-04', amountCents: 6000, label: 'A receber', projected: true },
      ],
      '2026-03-01',
      '2026-03-05',
      1000,
      '2026-03-02',
    );
    expect(dias).toHaveLength(5);
    expect(dias[0]!.balanceCents).toBe(6000);
    expect(dias[2]!.balanceCents).toBe(-3000);
    expect(firstNegativeDay(dias)?.date).toBe('2026-03-03');
    expect(dias[4]!.balanceCents).toBe(3000);
  });
  it('limites do mês', () => {
    expect(monthBounds('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  });
});

describe('aviso de caixa negativo', () => {
  const eventos = [{ date: '2026-03-02', amountCents: -5000, label: 'Aluguel', projected: false }];
  it('negativo que já começou antes de hoje diz o dia do começo', () => {
    const dias = cashFlowDays(eventos, '2026-03-01', '2026-03-05', 2000, '2026-03-04');
    const a = negativeCashAlert(dias, '2026-03-04');
    expect(a).toMatchObject({ date: '2026-03-02', kind: 'started', balanceCents: -3000, todayBalanceCents: -3000 });
  });
  it('negativo futuro é previsão', () => {
    const dias = cashFlowDays(eventos, '2026-03-01', '2026-03-05', 2000, '2026-03-01');
    expect(negativeCashAlert(dias, '2026-03-01')).toMatchObject({ date: '2026-03-02', kind: 'coming', todayBalanceCents: 2000 });
  });
  it('sem saldo negativo não avisa', () => {
    const dias = cashFlowDays(eventos, '2026-03-01', '2026-03-05', 9000, '2026-03-01');
    expect(negativeCashAlert(dias, '2026-03-01')).toBeNull();
  });
});
