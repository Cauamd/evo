import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  FEATURES, LEVELED_MODULES, PLANS, checkLimit, freeMonths, hasFeature, hasModuleLevel, minPlanForModule, parseLimitError, planById, planPriceLabel,
} from '../plans';

const sql = readFileSync(join(__dirname, '../../../../supabase/migrations/20261209000100_planos_limites.sql'), 'utf8');

describe('planos', () => {
  it('recursos do código batem com plan_features do banco', () => {
    const pairs = [...sql.matchAll(/\('([a-z-]+)', '(pro|completo|deluxe)'\)/g)].map((m) => [m[1], m[2]]);
    expect(pairs.length).toBe(FEATURES.length);
    for (const [id, min] of pairs) expect(FEATURES.find((f) => f.id === id)?.minPlan).toBe(min);
  });
  it('limites do código batem com plan_limits do banco', () => {
    for (const p of PLANS) {
      const m = sql.match(new RegExp(`\\('${p.id}', (\\w+), (\\w+), (\\w+), (\\w+)\\)`));
      expect(m, p.id).not.toBeNull();
      const [products, customers, sales, users] = m!.slice(1).map((v) => (v === 'null' ? null : Number(v)));
      expect(p.limits).toEqual({ products, customers, sales, users, units: p.id === 'deluxe' ? 2 : 1 });
    }
  });
  it('unidades: Deluxe tem 2, os outros só a principal (migration de unidades)', () => {
    const un = readFileSync(join(__dirname, '../../../../supabase/migrations/20261214000300_unidades.sql'), 'utf8');
    expect(un).toContain("set units = case plan when 'deluxe' then 2 else 1 end");
    expect(parseLimitError({ code: '53400', hint: 'units' })).toBe('units');
  });
  it('só o Essencial tem limite de cadastros', () => {
    expect(planById('essencial').limits.products).toBe(20);
    expect(planById('pro').limits.products).toBeNull();
  });
  it('cada plano libera ao menos o que o anterior libera', () => {
    for (let i = 1; i < PLANS.length; i++)
      for (const m of LEVELED_MODULES) if (PLANS[i - 1]!.levels[m]) expect(hasModuleLevel(PLANS[i]!.id, m, PLANS[i - 1]!.levels[m])).toBe(true);
  });
  it('recursos liberam do plano mínimo para cima', () => {
    expect(hasFeature('pro', 'orcamento-link')).toBe(false);
    expect(hasFeature('completo', 'orcamento-link')).toBe(true);
    expect(hasFeature('deluxe', 'orcamento-link')).toBe(true);
  });
  it('níveis por módulo', () => {
    expect(minPlanForModule('cash')).toBe('pro');
    expect(minPlanForModule('payroll')).toBe('completo');
    expect(minPlanForModule('sales', 'intermediario')).toBe('completo');
    expect(minPlanForModule('cash', 'avancado')).toBe('deluxe');
  });
  it('limite: pode criar até o limite', () => {
    expect(checkLimit('essencial', 'customers', 9).ok).toBe(true);
    expect(checkLimit('essencial', 'customers', 10)).toMatchObject({ ok: false, remaining: 0 });
    expect(checkLimit('pro', 'customers', 99999).ok).toBe(true);
  });
  it('erro 53400 vira o tipo do limite', () => {
    expect(parseLimitError({ code: '53400', hint: 'products' })).toBe('products');
    expect(parseLimitError({ code: '42501', hint: 'products' })).toBeNull();
    expect(parseLimitError({ code: '53400', hint: 'x' })).toBeNull();
  });
  it('preços', () => {
    expect(planPriceLabel(planById('essencial'))).toBe('Grátis');
    expect(planPriceLabel(planById('pro'))).toBe('R$ 49,90/mês');
    expect(planPriceLabel(planById('pro'), 'yearly')).toBe('R$ 499/ano');
    expect(freeMonths(planById('pro'))).toBe(2);
    expect(freeMonths(planById('completo'))).toBe(2);
  });
});
