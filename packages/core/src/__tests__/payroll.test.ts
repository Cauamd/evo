import { describe, expect, it } from 'vitest';
import { PAYROLL_SHOWN_LABEL, computePayroll, employeeProblems, payrollDueDate, payrollShownStatus, periodLabel } from '../payroll';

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

describe('cadastro da pessoa da equipe', () => {
  const ok = { name: 'Ana', payType: 'monthly' as const, amountCents: 150000, commissionPct: '5', payDay: '5' };
  it('cadastro certo não tem problema', () => {
    expect(employeeProblems(ok)).toEqual({});
    expect(employeeProblems({ ...ok, commissionPct: '2,5' })).toEqual({});
    expect(employeeProblems({ ...ok, payType: 'commission', amountCents: 0 })).toEqual({});
  });
  it('diz qual campo está errado', () => {
    expect(employeeProblems({ ...ok, commissionPct: '150', payDay: '45', amountCents: 0 })).toEqual({
      amount: 'Informe o salário.',
      commissionPct: 'A comissão vai de 0 a 100%.',
      payDay: 'O dia do pagamento vai de 1 a 31.',
    });
    expect(employeeProblems({ ...ok, name: '  ' }).name).toBe('Informe o nome.');
    expect(employeeProblems({ ...ok, payType: 'daily', amountCents: 0 }).amount).toBe('Informe o valor da diária.');
    expect(employeeProblems({ ...ok, payDay: '0' }).payDay).toBeDefined();
    expect(employeeProblems({ ...ok, payDay: '5,5' }).payDay).toBeDefined();
    expect(employeeProblems({ ...ok, commissionPct: 'abc' }).commissionPct).toBeDefined();
  });
});
