import { describe, expect, it } from 'vitest';
import { auditText, notificationHref } from '../audit';

describe('texto do registro', () => {
  it('cancelamento de venda', () => {
    expect(auditText({ action: 'sale.cancel', detail: { number: 12, total_cents: 7000, reason: 'Cliente desistiu' } })).toContain("Cancelou a venda #12");
  });
  it('ajuste de estoque tira e coloca', () => {
    expect(auditText({ action: 'stock.adjust', detail: { quantity: -2, reason: 'loss' } })).toBe('Tirou 2 do estoque (perda)');
    expect(auditText({ action: 'stock.adjust', detail: { quantity: 5, reason: 'count', note: 'recontagem' } })).toBe('Colocou 5 do estoque (contagem): recontagem');
  });
  it('módulo e permissões', () => {
    expect(auditText({ action: 'module.toggle', detail: { module: 'purchases', enabled: true } })).toBe('Ligou o módulo Compras');
    expect(auditText({ action: 'settings.permissions', detail: {} })).toBe('Mudou o que os funcionários podem fazer');
  });
  it('ação desconhecida mostra o código', () => {
    expect(auditText({ action: 'x.y', detail: {} })).toBe('x.y');
  });
});

describe('destino do aviso', () => {
  it('leva para a tela certa', () => {
    expect(notificationHref({ kind: 'receivable_due' })).toBe('/receber');
    expect(notificationHref({ kind: 'stock_low' })).toBe('/estoque');
  });
});
