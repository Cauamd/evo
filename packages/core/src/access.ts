/**
 * Acesso de funcionário por pessoa (ADR 0030): perfil pronto + ajuste fino por tela + permissões especiais.
 * O dono pode tudo, sempre. O banco confere as mesmas regras (`can()` e `can_screen()`); aqui é a régua da tela.
 *
 * As permissões antigas da empresa viram ações de tela:
 *   edit_products = Produtos/editar · adjust_stock = Estoque/editar · cancel_sales = Vendas/excluir.
 */

export const ACCESS_PROFILES = ['manager', 'seller', 'cashier', 'stock', 'custom'] as const;
export type AccessProfile = (typeof ACCESS_PROFILES)[number];

export const PROFILE_LABEL: Record<AccessProfile, string> = {
  manager: 'Gerente',
  seller: 'Vendedor',
  cashier: 'Caixa',
  stock: 'Estoquista',
  custom: 'Personalizado',
};

export const PROFILE_HINT: Record<AccessProfile, string> = {
  manager: 'Tudo, menos equipe e plano. Vê custo e lucro.',
  seller: 'Vende, cadastra clientes e consulta produtos e estoque.',
  cashier: 'Vende, abre e fecha o caixa.',
  stock: 'Produtos, estoque, fornecedores e compras.',
  custom: 'Você escolhe tela por tela.',
};

export const SCREEN_ACTIONS = ['view', 'create', 'edit', 'delete'] as const;
export type ScreenAction = (typeof SCREEN_ACTIONS)[number];

export const ACTION_LABEL: Record<ScreenAction, string> = { view: 'Ver', create: 'Criar', edit: 'Editar', delete: 'Excluir' };

/** Telas com permissão por ação. Chaves iguais às de `company_modules`. Equipe e folha é só do dono; relatórios vêm da permissão especial. */
export const ACCESS_SCREENS = ['dashboard', 'funnel', 'sales', 'quotes', 'cash', 'customers', 'products', 'stock', 'purchases'] as const;
export type AccessScreen = (typeof ACCESS_SCREENS)[number];

export const SCREEN_LABEL: Record<AccessScreen, string> = {
  dashboard: 'Dashboard',
  funnel: 'Funil de clientes',
  sales: 'Vendas',
  quotes: 'Orçamentos',
  cash: 'Caixa',
  customers: 'Clientes',
  products: 'Produtos',
  stock: 'Estoque',
  purchases: 'Compras e fornecedores',
};

export const SPECIAL_PERMS = ['see_costs', 'discount_prices', 'close_cash', 'see_reports'] as const;
export type SpecialPerm = (typeof SPECIAL_PERMS)[number];

export const SPECIAL_LABEL: Record<SpecialPerm, { label: string; hint: string }> = {
  see_costs: { label: 'Ver custo e lucro', hint: 'Sem isso, custo e lucro somem das telas, gráficos e exportações.' },
  discount_prices: { label: 'Dar desconto e mudar preço', hint: 'Na venda e no orçamento. Sem isso, vale o preço cadastrado.' },
  close_cash: { label: 'Fechar caixa', hint: 'Pode conferir e fechar o caixa do dia.' },
  see_reports: { label: 'Ver relatórios', hint: 'Relatórios de vendas e de compras.' },
};

export interface MemberPermissions {
  screens: Partial<Record<AccessScreen, ScreenAction[]>>;
  special: Record<SpecialPerm, boolean>;
}

const ALL: ScreenAction[] = ['view', 'create', 'edit', 'delete'];
const RW: ScreenAction[] = ['view', 'create', 'edit'];
const R: ScreenAction[] = ['view'];
const NONE_SPECIAL: Record<SpecialPerm, boolean> = { see_costs: false, discount_prices: false, close_cash: false, see_reports: false };

const PRESETS: Record<Exclude<AccessProfile, 'custom'>, MemberPermissions> = {
  manager: {
    screens: Object.fromEntries(ACCESS_SCREENS.map((s) => [s, ALL])) as MemberPermissions['screens'],
    special: { see_costs: true, discount_prices: true, close_cash: true, see_reports: true },
  },
  // Padrão do CLAUDE.md: vende, cadastra clientes, consulta produtos e estoque; sem custo, sem desconto, sem cancelar.
  seller: {
    screens: { dashboard: R, funnel: RW, sales: RW, quotes: RW, customers: RW, products: R, stock: R },
    special: { ...NONE_SPECIAL },
  },
  cashier: {
    screens: { dashboard: R, sales: RW, cash: RW, customers: RW, products: R },
    special: { ...NONE_SPECIAL, close_cash: true },
  },
  stock: {
    screens: { products: RW, stock: RW, purchases: RW },
    special: { ...NONE_SPECIAL, see_costs: true },
  },
};

/** Permissões do perfil pronto. "Personalizado" começa do Vendedor. */
export function presetFor(profile: AccessProfile): MemberPermissions {
  const base = PRESETS[profile === 'custom' ? 'seller' : profile];
  return {
    screens: Object.fromEntries(Object.entries(base.screens).map(([k, v]) => [k, [...v]])) as MemberPermissions['screens'],
    special: { ...base.special },
  };
}

const isScreen = (k: string): k is AccessScreen => (ACCESS_SCREENS as readonly string[]).includes(k);
const isAction = (a: unknown): a is ScreenAction => typeof a === 'string' && (SCREEN_ACTIONS as readonly string[]).includes(a);

/**
 * Normaliza o JSON gravado no banco: ignora tela e ação desconhecidas, põe em ordem e
 * garante "ver" quando há qualquer outra ação (não dá para editar o que não se vê).
 */
export function parseMemberPermissions(raw: unknown): MemberPermissions {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawScreens = (o.screens && typeof o.screens === 'object' ? o.screens : {}) as Record<string, unknown>;
  const rawSpecial = (o.special && typeof o.special === 'object' ? o.special : {}) as Record<string, unknown>;
  const screens: MemberPermissions['screens'] = {};
  for (const [k, v] of Object.entries(rawScreens)) {
    if (!isScreen(k) || !Array.isArray(v)) continue;
    const set = new Set(v.filter(isAction));
    if (set.size > 0) set.add('view');
    const acts = SCREEN_ACTIONS.filter((a) => set.has(a));
    if (acts.length) screens[k] = acts;
  }
  const special = Object.fromEntries(SPECIAL_PERMS.map((p) => [p, rawSpecial[p] === true])) as Record<SpecialPerm, boolean>;
  return { screens, special };
}

/** Liga ou desliga uma ação: tirar "ver" tira tudo; pôr qualquer ação põe "ver". */
export function toggleAction(p: MemberPermissions, screen: AccessScreen, action: ScreenAction, on: boolean): MemberPermissions {
  const atual = new Set(p.screens[screen] ?? []);
  if (on) {
    atual.add(action);
    atual.add('view');
  } else if (action === 'view') {
    atual.clear();
  } else {
    atual.delete(action);
  }
  const acts = SCREEN_ACTIONS.filter((a) => atual.has(a));
  const screens = { ...p.screens };
  if (acts.length) screens[screen] = acts;
  else delete screens[screen];
  return { screens, special: { ...p.special } };
}

/** `null` = dono (pode tudo). */
export type AccessActor = MemberPermissions | null;

export function canScreen(actor: AccessActor, screen: AccessScreen, action: ScreenAction = 'view'): boolean {
  if (!actor) return true;
  return actor.screens[screen]?.includes(action) ?? false;
}

export function canSpecial(actor: AccessActor, perm: SpecialPerm): boolean {
  return !actor || actor.special[perm];
}

/** Permissões antigas (nomes usados pelo banco em `can()`), derivadas das telas e das especiais. */
export type LegacyPermission = 'cancel_sales' | 'adjust_stock' | 'edit_products' | SpecialPerm;

export function canLegacy(actor: AccessActor, perm: LegacyPermission): boolean {
  if (!actor) return true;
  if (perm === 'edit_products') return canScreen(actor, 'products', 'edit');
  if (perm === 'adjust_stock') return canScreen(actor, 'stock', 'edit');
  if (perm === 'cancel_sales') return canScreen(actor, 'sales', 'delete');
  return canSpecial(actor, perm);
}

/** Qual perfil pronto bate exatamente com estas permissões (senão, Personalizado). */
export function profileOf(p: MemberPermissions): AccessProfile {
  const key = (x: MemberPermissions) => JSON.stringify(parseMemberPermissions(x));
  const alvo = key(p);
  const achado = (['manager', 'seller', 'cashier', 'stock'] as const).find((pr) => key(presetFor(pr)) === alvo);
  return achado ?? 'custom';
}

/** Que permissão cada rota pede (web e app usam as mesmas rotas). Rota fora da lista não depende de perfil. */
export const ROUTE_ACCESS: Record<string, AccessScreen | 'see_reports'> = {
  '/dashboard': 'dashboard',
  '/funil': 'funnel',
  '/vendas': 'sales',
  '/receber': 'sales',
  '/cobrancas': 'sales',
  '/orcamentos': 'quotes',
  '/caixa': 'cash',
  '/clientes': 'customers',
  '/produtos': 'products',
  '/estoque': 'stock',
  '/fornecedores': 'purchases',
  '/compras': 'purchases',
  '/resumo': 'see_reports',
  '/relatorio-vendas': 'see_reports',
  '/relatorio-compras': 'see_reports',
};

/** Pode abrir a rota? Considera o prefixo (/vendas/123 usa a regra de /vendas). */
export function canRoute(actor: AccessActor, route: string): boolean {
  if (!actor) return true;
  const base = '/' + (route.split('/')[1] ?? '');
  const need = ROUTE_ACCESS[base];
  if (!need) return true;
  return need === 'see_reports' ? actor.special.see_reports : canScreen(actor, need);
}
