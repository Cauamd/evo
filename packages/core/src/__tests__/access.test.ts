import { describe, expect, it } from 'vitest';

import { canLegacy, canRoute, canScreen, canSpecial, parseMemberPermissions, presetFor, profileOf, toggleAction } from '../access';

describe('acesso por funcionário', () => {
  it('dono (null) pode tudo', () => {
    expect(canScreen(null, 'stock', 'delete')).toBe(true);
    expect(canSpecial(null, 'see_costs')).toBe(true);
    expect(canLegacy(null, 'cancel_sales')).toBe(true);
  });

  it('vendedor segue o padrão: vende, cadastra cliente, só consulta produto e estoque, sem custo nem desconto', () => {
    const v = presetFor('seller');
    expect(canScreen(v, 'sales', 'create')).toBe(true);
    expect(canScreen(v, 'customers', 'edit')).toBe(true);
    expect(canScreen(v, 'products', 'view')).toBe(true);
    expect(canScreen(v, 'products', 'edit')).toBe(false);
    expect(canScreen(v, 'stock', 'view')).toBe(true);
    expect(canScreen(v, 'cash')).toBe(false);
    expect(canLegacy(v, 'see_costs')).toBe(false);
    expect(canLegacy(v, 'discount_prices')).toBe(false);
    expect(canLegacy(v, 'cancel_sales')).toBe(false);
  });

  it('as permissões antigas saem das ações de tela', () => {
    const e = presetFor('stock');
    expect(canLegacy(e, 'edit_products')).toBe(true);
    expect(canLegacy(e, 'adjust_stock')).toBe(true);
    expect(canLegacy(e, 'cancel_sales')).toBe(false);
    expect(canLegacy(presetFor('manager'), 'cancel_sales')).toBe(true);
    expect(canLegacy(presetFor('cashier'), 'close_cash')).toBe(true);
    expect(canLegacy(presetFor('seller'), 'close_cash')).toBe(false);
  });

  it('o preset é uma cópia: mexer nele não muda o próximo', () => {
    const a = presetFor('seller');
    a.screens.sales?.push('delete');
    a.special.see_costs = true;
    expect(canScreen(presetFor('seller'), 'sales', 'delete')).toBe(false);
    expect(presetFor('seller').special.see_costs).toBe(false);
  });

  it('lê o JSON do banco ignorando o desconhecido e garantindo "ver"', () => {
    const p = parseMemberPermissions({ screens: { sales: ['edit', 'xx'], payroll: ['view'], nada: 'x' }, special: { see_costs: true, outra: true } });
    expect(p.screens).toEqual({ sales: ['view', 'edit'] });
    expect(p.special).toEqual({ see_costs: true, discount_prices: false, close_cash: false, see_reports: false });
    expect(parseMemberPermissions(null)).toEqual({ screens: {}, special: { see_costs: false, discount_prices: false, close_cash: false, see_reports: false } });
  });

  it('tirar "ver" tira a tela inteira; pôr uma ação põe "ver"', () => {
    let p = parseMemberPermissions({});
    p = toggleAction(p, 'stock', 'edit', true);
    expect(p.screens.stock).toEqual(['view', 'edit']);
    p = toggleAction(p, 'stock', 'edit', false);
    expect(p.screens.stock).toEqual(['view']);
    p = toggleAction(p, 'stock', 'view', false);
    expect(p.screens.stock).toBeUndefined();
  });

  it('reconhece o perfil pronto e cai em Personalizado quando muda', () => {
    expect(profileOf(presetFor('cashier'))).toBe('cashier');
    expect(profileOf(toggleAction(presetFor('cashier'), 'stock', 'view', true))).toBe('custom');
  });

  it('rotas seguem a tela, com o prefixo', () => {
    const v = presetFor('seller');
    expect(canRoute(null, '/caixa')).toBe(true);
    expect(canRoute(v, '/vendas/123')).toBe(true);
    expect(canRoute(v, '/caixa')).toBe(false);
    expect(canRoute(v, '/relatorio-vendas')).toBe(false);
    expect(canRoute(presetFor('manager'), '/resumo')).toBe(true);
    expect(canRoute(v, '/avisos')).toBe(true);
  });
});
