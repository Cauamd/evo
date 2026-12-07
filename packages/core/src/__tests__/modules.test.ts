import { describe, expect, it } from 'vitest';

import { activeDependents, activeModules, MODULE_KEYS, missingDependencies, MODULES } from '..';

describe('módulos', () => {
  it('catálogo cobre todas as chaves, sem repetir', () => {
    expect(MODULES.map((m) => m.key).sort()).toEqual([...MODULE_KEYS].sort());
  });

  it('dependências só apontam para módulos que existem', () => {
    for (const m of MODULES) for (const d of m.dependsOn) expect(MODULE_KEYS).toContain(d);
  });

  it('menu mostra só os ativos, na ordem do catálogo', () => {
    expect(activeModules(['funnel', 'customers', 'sales', 'products']).map((m) => m.key)).toEqual([
      'sales',
      'customers',
      'products',
      'funnel',
    ]);
  });

  it('ligar e desligar um módulo muda o menu', () => {
    const base = ['products', 'customers', 'sales'];
    expect(activeModules(base).map((m) => m.key)).not.toContain('funnel');
    expect(activeModules([...base, 'funnel']).map((m) => m.key)).toContain('funnel');
  });

  it('ignora chave desconhecida', () => {
    expect(activeModules(['nao-existe', 'sales']).map((m) => m.key)).toEqual(['sales']);
  });

  it('aponta o que falta ligar', () => {
    expect(missingDependencies('sales', ['customers']).map((m) => m.key)).toEqual(['products']);
    expect(missingDependencies('sales', ['products'])).toEqual([]);
    expect(missingDependencies('customer_history', ['customers']).map((m) => m.key)).toEqual([
      'sales',
    ]);
  });

  it('aponta quem depende antes de desligar', () => {
    expect(
      activeDependents('products', ['products', 'sales', 'dashboard']).map((m) => m.key),
    ).toEqual(['sales']);
    expect(activeDependents('funnel', ['funnel', 'customers'])).toEqual([]);
  });
});
