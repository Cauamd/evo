import { describe, expect, it } from 'vitest';

import { saudacao } from '../dates';

// São Paulo fica em UTC−3 (sem horário de verão).
const sp = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 13, h + 3, m));

describe('saudacao', () => {
  it('segue a hora de São Paulo', () => {
    expect(saudacao(sp(0, 23))).toBe('Boa noite');
    expect(saudacao(sp(4, 59))).toBe('Boa noite');
    expect(saudacao(sp(5))).toBe('Bom dia');
    expect(saudacao(sp(11, 59))).toBe('Bom dia');
    expect(saudacao(sp(12))).toBe('Boa tarde');
    expect(saudacao(sp(17, 59))).toBe('Boa tarde');
    expect(saudacao(sp(18))).toBe('Boa noite');
  });
});
