import { describe, expect, it } from 'vitest';

import { EMPTY_SITE_CONTENT, parseSiteContent, siteContentPayload, siteContentProblems, siteModel, slugProblem, slugify } from '../site';

describe('endereço do site', () => {
  it('vira endereço sem acento', () => {
    expect(slugify('Café do Porto!')).toBe('cafe-do-porto');
    expect(slugify('  Ótica   São João  ')).toBe('otica-sao-joao');
  });
  it('curto demais vira padrão', () => {
    expect(slugify('A')).toBe('meu-negocio');
  });
  it('corta em 40 sem hífen no fim', () => {
    const s = slugify('a'.repeat(39) + ' bc');
    expect(s.length).toBeLessThanOrEqual(40);
    expect(s.endsWith('-')).toBe(false);
  });
  it('valida como o banco', () => {
    expect(slugProblem('cafe-do-porto')).toBeNull();
    expect(slugProblem('ab')).not.toBeNull();
    expect(slugProblem('-cafe')).not.toBeNull();
    expect(slugProblem('cafe--porto')).not.toBeNull();
    expect(slugProblem('Cafe')).not.toBeNull();
    expect(slugProblem('admin')).toMatch(/reservado/);
  });
});

describe('conteúdo', () => {
  it('vazio', () => {
    expect(parseSiteContent(null)).toEqual(EMPTY_SITE_CONTENT);
  });
  it('ida e volta', () => {
    const c = { ...EMPTY_SITE_CONTENT, name: 'Café', whatsapp: '11987654321', featured: ['a'], showMap: true, seo: { title: 'T', description: 'D' } };
    expect(parseSiteContent(siteContentPayload(c))).toEqual(c);
  });
  it('WhatsApp só números e limite de destaques', () => {
    const p = siteContentPayload({ ...EMPTY_SITE_CONTENT, whatsapp: '(11) 98765-4321', featured: Array.from({ length: 10 }, (_, i) => String(i)) });
    expect(p.whatsapp).toBe('11987654321');
    expect(p.featured).toHaveLength(8);
  });
  it('aponta textos grandes e telefone sem DDD', () => {
    const e = siteContentProblems({ ...EMPTY_SITE_CONTENT, slogan: 'x'.repeat(81), whatsapp: '98765' });
    expect(e.slogan).toBeDefined();
    expect(e.whatsapp).toBeDefined();
    expect(siteContentProblems(EMPTY_SITE_CONTENT)).toEqual({});
  });
  it('modelo desconhecido cai no primeiro', () => {
    expect(siteModel('xyz').id).toBe('aurora');
  });
});
