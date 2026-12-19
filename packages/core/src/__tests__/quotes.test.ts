import { describe, expect, it } from 'vitest';
import { QUOTE_STATUS_LABEL, pendingQuoteKind, quoteCanBeShared, quoteEffectiveStatus, quoteTotals, quoteValidUntil, quoteWhatsAppMessage, receiptWhatsAppMessage, whatsappShareLink } from '../quotes';

describe('orçamentos', () => {
  it('pendência na ficha do cliente: aberto e aprovado; pago, recusado e vencido ficam de fora', () => {
    expect(pendingQuoteKind('sent', '2026-12-20', '2026-12-12')).toBe('open');
    expect(pendingQuoteKind('draft', '2026-12-12', '2026-12-12')).toBe('open');
    expect(pendingQuoteKind('approved', '2026-11-01', '2026-12-12')).toBe('approved');
    expect(pendingQuoteKind('sent', '2026-12-11', '2026-12-12')).toBeNull();
    expect(pendingQuoteKind('paid', '2026-12-20', '2026-12-12')).toBeNull();
    expect(pendingQuoteKind('declined', '2026-12-20', '2026-12-12')).toBeNull();
    expect(pendingQuoteKind('canceled', '2026-12-20', '2026-12-12')).toBeNull();
  });
  it('rascunho e enviado vencem; aprovado e pago não', () => {
    expect(quoteEffectiveStatus('sent', '2026-12-08', '2026-12-09')).toBe('expired');
    expect(quoteEffectiveStatus('draft', '2026-12-09', '2026-12-09')).toBe('draft');
    expect(quoteEffectiveStatus('approved', '2026-12-01', '2026-12-09')).toBe('approved');
    expect(quoteEffectiveStatus('paid', '2026-12-01', '2026-12-09')).toBe('paid');
  });
  it('totais batem com o banco', () => {
    expect(quoteTotals([{ quantity: 2, unitPriceCents: 3500 }, { quantity: 1.5, unitPriceCents: 1000, discountCents: 100 }], 500)).toEqual({ subtotalCents: 8400, totalCents: 7900 });
    expect(quoteTotals([{ quantity: 1, unitPriceCents: 100 }], 999).totalCents).toBe(0);
  });
  it('validade de 7 dias por padrão', () => {
    expect(quoteValidUntil('2026-12-09')).toBe('2026-12-16');
    expect(quoteValidUntil('2026-12-28', 7)).toBe('2027-01-04');
  });
  it('wa.me com e sem telefone', () => {
    expect(whatsappShareLink('oi', '(14) 99112-1573')).toBe('https://wa.me/5514991121573?text=oi');
    expect(whatsappShareLink('oi a b', null)).toBe('https://wa.me/?text=oi%20a%20b');
    expect(whatsappShareLink('oi', '123')).toBe('https://wa.me/?text=oi');
  });
  it('mensagens', () => {
    const m = quoteWhatsAppMessage({ companyName: 'Loja', customerFirstName: 'Maria', number: 3, totalCents: 7000, url: 'https://x/o/abc', validUntil: '2026-12-16' });
    expect(m).toContain('Olá, Maria!');
    expect(m).toContain('nº 3');
    expect(m).toContain('16/12/2026');
    expect(m).toContain('https://x/o/abc');
    expect(receiptWhatsAppMessage({ companyName: 'Loja', number: 9, totalCents: 100, url: 'u' }).startsWith('Olá!')).toBe(true);
  });

  it('cancelado pela loja tem nome próprio e não se envia mais', () => {
    expect(QUOTE_STATUS_LABEL.canceled).toBe('Cancelado');
    expect(quoteCanBeShared('canceled')).toBe(false);
    expect(quoteCanBeShared('draft')).toBe(false);
    expect(quoteCanBeShared('sent')).toBe(true);
    expect(quoteCanBeShared('declined')).toBe(true);
    expect(quoteEffectiveStatus('canceled', '2026-01-01', '2026-12-12')).toBe('canceled');
  });
});
