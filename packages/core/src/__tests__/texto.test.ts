import { describe, expect, it } from 'vitest';

import { exportFileName, fimDeFrase, plural } from '../texto';

describe('textos', () => {
  it('não dobra o ponto depois de unidade abreviada', () => {
    expect(fimDeFrase('Agora: 9 un.')).toBe('Agora: 9 un.');
    expect(fimDeFrase('Agora: 2,5 kg')).toBe('Agora: 2,5 kg.');
  });
  it('plural', () => {
    expect(plural(1, 'pronta', 'prontas')).toBe('1 pronta');
    expect(plural(0, 'pronta', 'prontas')).toBe('0 prontas');
    expect(plural(3, 'pronta', 'prontas')).toBe('3 prontas');
  });
  it('planilha com nome em português', () => {
    expect(exportFileName('sales')).toBe('evo-vendas.csv');
    expect(exportFileName('customers')).toBe('evo-clientes.csv');
  });
});
