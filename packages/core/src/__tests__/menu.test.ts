import { describe, expect, it } from 'vitest';

import { MENU_SECTIONS, groupBySection, sectionOf } from '../menu';

describe('menu em seções', () => {
  it('tem as quatro seções do protótipo, na ordem', () => {
    expect(MENU_SECTIONS.map((s) => s.label)).toEqual(['Operação', 'Financeiro', 'Equipe', 'Minha empresa']);
  });

  it('põe cada tela na seção certa e o resto em Minha empresa', () => {
    expect(sectionOf('/vendas')).toBe('operacao');
    expect(sectionOf('/pagar')).toBe('financeiro');
    expect(sectionOf('/resumo')).toBe('financeiro');
    expect(sectionOf('/equipe')).toBe('equipe');
    expect(sectionOf('/configuracoes')).toBe('empresa');
  });

  it('agrupa na ordem das seções, mantém a ordem dos itens e some com seção vazia', () => {
    const itens = ['/pagar', '/vendas', '/produtos', '/configuracoes'];
    const grupos = groupBySection(itens, sectionOf);
    expect(grupos.map((g) => g.section)).toEqual(['operacao', 'financeiro', 'empresa']);
    expect(grupos[0]?.items).toEqual(['/vendas', '/produtos']);
  });

  it('lista vazia não gera seção', () => {
    expect(groupBySection([], sectionOf)).toEqual([]);
  });
});
