import { describe, expect, it } from 'vitest';

import { customerMatches } from '../customers';

const ana = { name: 'Ana Conceição', phone: '14991121573', document: '123.456.789-09' };

describe('customerMatches', () => {
  it('acha por nome sem acento e sem caixa', () => {
    expect(customerMatches(ana, 'conceicao')).toBe(true);
    expect(customerMatches(ana, 'ANA')).toBe(true);
    expect(customerMatches(ana, 'Bruno')).toBe(false);
  });
  it('acha por telefone e documento com ou sem máscara', () => {
    expect(customerMatches(ana, '(14) 99112')).toBe(true);
    expect(customerMatches(ana, '456789')).toBe(true);
    expect(customerMatches(ana, '12')).toBe(false);
  });
  it('termo vazio casa com todos', () => {
    expect(customerMatches({ name: 'Sem telefone' }, '  ')).toBe(true);
  });
});
