/**
 * Seções do menu (web: barra lateral; app: folha "Mais"), do protótipo evo-sistema 30ecbef.
 * Web e app agrupam as telas pelas mesmas seções. Seção sem item visível não aparece.
 */
export type MenuSection = 'operacao' | 'financeiro' | 'equipe' | 'empresa';

export const MENU_SECTIONS: readonly { id: MenuSection; label: string }[] = [
  { id: 'operacao', label: 'Operação' },
  { id: 'financeiro', label: 'Financeiro' },
  { id: 'equipe', label: 'Equipe' },
  { id: 'empresa', label: 'Minha empresa' },
];

/** Seção de cada tela, pela rota. Rota fora da lista cai em "Minha empresa". */
export const ROUTE_SECTION: Readonly<Record<string, MenuSection>> = {
  '/dashboard': 'operacao',
  '/funil': 'operacao',
  '/vendas': 'operacao',
  '/orcamentos': 'operacao',
  '/caixa': 'operacao',
  '/clientes': 'operacao',
  '/produtos': 'operacao',
  '/estoque': 'operacao',
  '/fornecedores': 'operacao',
  '/compras': 'operacao',

  '/receber': 'financeiro',
  '/cobrancas': 'financeiro',
  '/pagar': 'financeiro',
  '/financeiro': 'financeiro',
  '/conciliacao': 'financeiro',
  '/resumo': 'financeiro',
  '/relatorio-vendas': 'financeiro',
  '/relatorio-compras': 'financeiro',

  '/meu-painel': 'equipe',
  '/equipe': 'equipe',
  '/unidades': 'empresa',
  '/site': 'empresa',
  '/implantacao': 'empresa',
  '/suporte': 'empresa',
};

export function sectionOf(route: string): MenuSection {
  return ROUTE_SECTION[route] ?? 'empresa';
}

/** Agrupa os itens nas seções, na ordem de MENU_SECTIONS e mantendo a ordem dos itens; sem seção vazia. */
export function groupBySection<T>(items: readonly T[], sectionFor: (item: T) => MenuSection): { section: MenuSection; label: string; items: T[] }[] {
  return MENU_SECTIONS.map((s) => ({ section: s.id, label: s.label, items: items.filter((i) => sectionFor(i) === s.id) })).filter((g) => g.items.length > 0);
}
