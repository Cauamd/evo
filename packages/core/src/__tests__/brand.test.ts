import { describe, expect, it } from 'vitest';

import { EVO_BRAND, accessibleBrand, brandInitials, brandPayload, brandTokens, contrast, contrastText, mix, onDark, parseBrand, parsePublicBrand } from '../brand';

describe('contraste', () => {
  it('preto no branco dá 21:1', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 1);
  });
  it('escolhe o texto que dá mais contraste', () => {
    expect(contrastText('#1f7a4d')).toBe('#ffffff');
    expect(contrastText('#f2c57c')).toBe('#0a0b1e');
  });
  it('mistura no meio do caminho', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
});

describe('accessibleBrand', () => {
  it('mantém uma cor que já passa em AA', () => {
    const c = accessibleBrand('#1F7A4D');
    expect(c.brand).toBe('#1f7a4d');
    expect(c.adjusted).toBe(false);
    expect(c.ratio).toBeGreaterThanOrEqual(4.5);
  });
  it('ajusta uma cor clara demais até 4,5:1', () => {
    for (const cor of ['#ffff00', '#22c1c3', '#ff8a4c', '#888888', '#7f7f7f']) {
      const c = accessibleBrand(cor);
      expect(contrast(c.brand, c.contrastText)).toBeGreaterThanOrEqual(4.5);
      expect(c.illegible).toBe(false);
    }
  });
  it('cor inválida vira a do Evo', () => {
    expect(accessibleBrand('verde').brand).toBe(EVO_BRAND.primary);
  });
});

describe('brandTokens', () => {
  it('padrão Evo não escreve variáveis', () => {
    expect(brandTokens(EVO_BRAND).vars).toEqual({});
  });
  it('cor, fonte e cantos próprios', () => {
    const t = brandTokens({ ...EVO_BRAND, primary: '#1f7a4d', font: 'serifa', corners: 'reto', theme: 'escuro' });
    expect(t.vars['--brand']).toBe('#1f7a4d');
    expect(t.vars['--brand-contrast']).toBe('#ffffff');
    expect(t.vars['--font-sans']).toContain('serif');
    expect(t.vars['--radius-card']).toBe('6px');
    expect(t.theme).toBe('escuro');
  });
  it('ícone ativo legível na barra escura', () => {
    expect(contrast(onDark('#2d3748'), '#12143a')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('banco ⇄ tela', () => {
  it('vazio é o padrão Evo', () => {
    expect(parseBrand({})).toEqual(EVO_BRAND);
    expect(parseBrand(null)).toEqual(EVO_BRAND);
  });
  it('ida e volta', () => {
    const b = { ...EVO_BRAND, primary: '#0e6ba8', businessName: 'Café Azul', business: { ...EVO_BRAND.business, doc: '123' } };
    expect(parseBrand(brandPayload(b))).toEqual(b);
  });
  it('valor estranho cai no padrão', () => {
    expect(parseBrand({ theme: 'neon', primary: 'azul' })).toMatchObject({ theme: 'evo', primary: EVO_BRAND.primary });
  });
  it('marca pública', () => {
    expect(parsePublicBrand(null)).toBeNull();
    expect(parsePublicBrand({ primary: '#1f7a4d', receipt_footer: '', thanks: 'Valeu' })).toMatchObject({ primary: '#1f7a4d', receiptFooter: null, thanks: 'Valeu' });
  });
  it('iniciais', () => {
    expect(brandInitials('barbearia do zé')).toBe('BD');
    expect(brandInitials('  ')).toBe('E');
  });
});
