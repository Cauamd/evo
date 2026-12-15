import { describe, expect, it } from 'vitest';

import { goalPercent, panelLine } from '../panel';

describe('meu painel', () => {
  it('percentual da meta', () => {
    expect(goalPercent(5000, 20000)).toBe(25);
    expect(goalPercent(30000, 20000)).toBe(150);
    expect(goalPercent(100, 0)).toBeNull();
  });

  it('frase conforme o andamento', () => {
    expect(panelLine(100, 'Bia')).toContain('meta batida');
    expect(panelLine(75, 'Bia')).toContain('Falta pouco');
    expect(panelLine(10, 'Bia')).toContain('Bom ritmo');
    expect(panelLine(null, 'Bia')).toContain('primeira venda');
  });
});
