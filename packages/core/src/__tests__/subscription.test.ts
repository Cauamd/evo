import { describe, expect, it } from 'vitest';
import { exportHeader, exportRows, subscriptionBanner, type SubscriptionInfo } from '../subscription';

const base: SubscriptionInfo = { plan: 'deluxe', contractedPlan: 'essencial', billingCycle: 'monthly', requestedPlan: null, requestedCycle: null, state: 'trial', status: 'trial', trialEndsAt: '2026-12-22', paidUntil: null, graceEndsAt: null, daysLeft: 14, priceCents: null, writable: true };

describe('faixa de assinatura', () => {
  it('teste com muitos dias é informativo', () => {
    expect(subscriptionBanner(base)).toMatchObject({ tone: 'info', title: 'Teste grátis: faltam 14 dias' });
  });
  it('teste nos últimos dias vira aviso', () => {
    expect(subscriptionBanner({ ...base, daysLeft: 1 })).toMatchObject({ tone: 'aviso', title: 'Teste grátis: faltam 1 dia' });
    expect(subscriptionBanner({ ...base, daysLeft: 0 })?.title).toBe('Seu teste grátis termina hoje');
  });
  it('teste vencido avisa que é só consulta', () => {
    expect(subscriptionBanner({ ...base, state: 'trial_expired', writable: false })).toMatchObject({ tone: 'erro' });
  });
  it('assinatura em dia e longe do vencimento não mostra nada', () => {
    expect(subscriptionBanner({ ...base, state: 'active', status: 'active', paidUntil: '2027-01-20', daysLeft: 30 })).toBeNull();
  });
  it('perto do vencimento e na tolerância', () => {
    expect(subscriptionBanner({ ...base, state: 'active', status: 'active', paidUntil: '2026-12-12', daysLeft: 4 })?.title).toBe('Sua assinatura vence em 4 dias');
    expect(subscriptionBanner({ ...base, state: 'grace', status: 'active', graceEndsAt: '2026-12-19', daysLeft: -3 })?.text).toContain('19/12');
  });
  it('atrasada e cancelada são erro', () => {
    expect(subscriptionBanner({ ...base, state: 'overdue', writable: false })?.tone).toBe('erro');
    expect(subscriptionBanner({ ...base, state: 'canceled', writable: false })?.tone).toBe('erro');
  });
});

describe('exportação', () => {
  const data = { columns: ['Nome', 'Preço (centavos)', 'Ativo'], rows: [['Caneca', 3500, true], ['Boné', null, false]] };
  it('centavos viram reais com vírgula', () => {
    expect(exportHeader(data)).toEqual(['Nome', 'Preço (R$)', 'Ativo']);
    expect(exportRows(data)).toEqual([['Caneca', '35,00', 'sim'], ['Boné', '', 'não']]);
  });
});
