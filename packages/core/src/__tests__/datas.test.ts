import { describe, expect, it } from 'vitest';

import { isoFromBR, mascararData } from '../dates';

describe('datas digitadas', () => {
  it('máscara dd/mm/aaaa', () => {
    expect(mascararData('2')).toBe('2');
    expect(mascararData('2105')).toBe('21/05');
    expect(mascararData('21051990')).toBe('21/05/1990');
    expect(mascararData('21/05/19901234')).toBe('21/05/1990');
  });
  it('converte só data completa e que existe', () => {
    expect(isoFromBR('25/12/2026')).toBe('2026-12-25');
    expect(isoFromBR('29/02/2024')).toBe('2024-02-29');
    expect(isoFromBR('29/02/2026')).toBeNull();
    expect(isoFromBR('31/04/2026')).toBeNull();
    expect(isoFromBR('25/12')).toBeNull();
  });
});
