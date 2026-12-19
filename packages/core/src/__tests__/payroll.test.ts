import { describe, expect, it } from 'vitest';
import { PAYROLL_SHOWN_LABEL, computePayroll, payrollDueDate, payrollShownStatus, periodLabel } from '../payroll';

describe('folha', () => {
  const base = { amountCents: 200000, commissionPct: 5, salesCents: 20000, advancesCents: 15000, discountsCents: 1000, payType: 'monthly' as const };
  it('fixo + comissão − vale − desconto', () => {
    expect(computePayroll(base)).toMatchObject({ baseCents: 200000, commissionCents: 1000, totalCents: 185000 });
  });
  it('diária × dias', () => {
    expect(computePayroll({ ...base, payType: 'daily', amountCents: 10000, days: 12, commissionPct: 0, advancesCents: 0, discountsCents: 0 }).totalCents).toBe(120000);
  });
  it('só comissão não tem base', () => {
    expect(computePayroll({ ...base, payType: 'commission', advancesCents: 0, discountsCents: 0 }).totalCents).toBe(1000);
  });
  it('nunca negativo', () => {
    expect(computePayroll({ ...base, advancesCents: 999999 }).totalCents).toBe(0);
  });
  it('dia 31 em mês curto vira o último dia', () => {
    expect(payrollDueDate('2026-02', 31)).toBe('2026-02-28');
    expect(payrollDueDate('2026-12', 5)).toBe('2026-12-05');
  });
  it('rótulo do período', () => {
    expect(periodLabel('2026-12')).toBe('dezembro de 2026');
  });
});

describe('situação da folha na tela', () => {
  it('agendado com o dia já passado vira Atrasado; no dia ou depois do pagamento não', () => {
    expect(payrollShownStatus('scheduled', '2026-12-05', '2026-12-19')).toBe('late');
    expect(payrollShownStatus('scheduled', '2026-12-19', '2026-12-19')).toBe('scheduled');
    expect(payrollShownStatus('scheduled', '2026-12-25', '2026-12-19')).toBe('scheduled');
    expect(payrollShownStatus('paid', '2026-12-05', '2026-12-19')).toBe('paid');
    expect(payrollShownStatus('canceled', '2026-12-05', '2026-12-19')).toBe('canceled');
    expect(PAYROLL_SHOWN_LABEL.late).toBe('Atrasado');
  });
});
