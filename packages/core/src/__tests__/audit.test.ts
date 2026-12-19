import { describe, expect, it } from 'vitest';
import { auditText, notificationHref } from '../audit';

describe('texto do registro', () => {
  it('cancelamento de venda', () => {
    expect(auditText({ action: 'sale.cancel', detail: { number: 12, total_cents: 7000, reason: 'Cliente desistiu' } })).toContain("Cancelou a venda #12");
  });
  it('ajuste de estoque tira e coloca', () => {
    expect(auditText({ action: 'stock.adjust', detail: { quantity: -2, reason: 'loss' } })).toBe('Tirou 2 do estoque (perda)');
    expect(auditText({ action: 'stock.adjust', detail: { quantity: 5, reason: 'count', note: 'recontagem' } })).toBe('Colocou 5 no estoque (contagem): recontagem');
    // Registro antigo com fração: número em pt-BR.
    expect(auditText({ action: 'stock.adjust', detail: { quantity: -1.5, reason: 'loss' } })).toBe('Tirou 1,5 do estoque (perda)');
    // Registro novo: unidade e nome.
    expect(auditText({ action: 'stock.adjust', detail: { quantity: -1.5, unit: 'kg', name: 'Arroz', reason: 'loss' } })).toBe('Tirou 1,5 kg de Arroz do estoque (perda)');
    expect(auditText({ action: 'module.toggle', detail: { module: 'cash', enabled: true } })).toBe('Ligou o módulo Caixa');
    expect(auditText({ action: 'module.toggle', detail: { module: 'payroll', enabled: false } })).toBe('Desligou o módulo Equipe e folha');
  });
  it('módulo e permissões', () => {
    expect(auditText({ action: 'module.toggle', detail: { module: 'purchases', enabled: true } })).toBe('Ligou o módulo Compras e fornecedores');
    expect(auditText({ action: 'settings.permissions', detail: {} })).toBe('Mudou o que os funcionários podem fazer');
  });
  it('regra de venda sem estoque', () => {
    expect(auditText({ action: 'settings.stock_policy', detail: { before: 'warn', after: 'block' } })).toBe('Mudou a regra de venda sem estoque: de avisar para bloquear a venda');
    expect(auditText({ action: 'settings.stock_policy', detail: { before: 'block', after: 'warn' } })).toBe('Mudou a regra de venda sem estoque: de bloquear para avisar e deixar vender');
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
