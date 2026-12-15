import { describe, expect, it } from 'vitest';

import { chargeFormSchema, chargeShareText, chargeStatus, looksLikeAsaasKey, netAfterFee } from '../charges';

describe('cobranças', () => {
  it('vencida é calculada na leitura', () => {
    expect(chargeStatus({ status: 'pending', dueOn: '2026-12-13' }, '2026-12-14')).toBe('overdue');
    expect(chargeStatus({ status: 'pending', dueOn: '2026-12-14' }, '2026-12-14')).toBe('pending');
    expect(chargeStatus({ status: 'paid', dueOn: '2026-12-01' }, '2026-12-14')).toBe('paid');
  });
  it('líquido pela taxa', () => {
    expect(netAfterFee(10000, 1.99)).toBe(9801);
    expect(netAfterFee(10000, 0)).toBe(10000);
    expect(netAfterFee(10000, -1)).toBe(10000);
  });
  it('formulário', () => {
    const ok = { customerId: '7d3b1a8e-1c2d-4e5f-8a9b-0c1d2e3f4a5b', salePaymentId: null, amountCents: 500, method: 'pix', dueOn: '2026-12-20', description: 'Serviço' };
    expect(chargeFormSchema.safeParse(ok).success).toBe(true);
    const r = chargeFormSchema.safeParse({ ...ok, amountCents: 499 });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('O Asaas cobra a partir de R$ 5,00.');
  });
  it('chave e texto para o cliente', () => {
    expect(looksLikeAsaasKey('$aact_hmlg_0000000000000000abcd')).toBe(true);
    expect(looksLikeAsaasKey('curta')).toBe(false);
    const t = chargeShareText({ customerName: 'Marina Costa', amountLabel: 'R$ 70,00', dueLabel: '20/12/2026', link: 'https://x', pixCode: null });
    expect(t).toBe('Olá, Marina! Segue a cobrança de R$ 70,00, com vencimento em 20/12/2026.\nPague por aqui: https://x');
  });
});
