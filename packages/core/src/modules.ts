/**
 * Módulos do Evo (companies ↔ company_modules.module_key).
 * As dependências espelham a função SQL `module_dependencies` (ADR 0005); o banco é quem
 * garante a regra, aqui só servem para avisar a pessoa antes de tentar.
 */
export const MODULE_KEYS = [
  'customers',
  'products',
  'stock',
  'sales',
  'customer_history',
  'purchases',
  'reports',
  'dashboard',
  'quotes',
  'funnel',
  'cash',
  'payroll',
] as const;

export type ModuleKey = (typeof MODULE_KEYS)[number];

export interface ModuleInfo {
  key: ModuleKey;
  label: string;
  description: string;
  dependsOn: readonly ModuleKey[];
}

/** Na ordem em que aparecem no menu. */
export const MODULES: readonly ModuleInfo[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    description: 'Faturamento, gráficos e alertas do negócio.',
    dependsOn: ['sales'],
  },
  {
    key: 'sales',
    label: 'Vendas',
    description: 'Registrar vendas, pagamentos e cancelamentos.',
    dependsOn: ['products'],
  },
  {
    key: 'customers',
    label: 'Clientes',
    description: 'Cadastro e busca de clientes.',
    dependsOn: [],
  },
  {
    key: 'customer_history',
    label: 'Histórico por cliente',
    description: 'Tudo que cada cliente já comprou.',
    dependsOn: ['customers', 'sales'],
  },
  {
    key: 'products',
    label: 'Produtos',
    description: 'Produtos, insumos e serviços.',
    dependsOn: [],
  },
  {
    key: 'stock',
    label: 'Estoque',
    description: 'Saldo, entradas, ajustes e alertas.',
    dependsOn: ['products'],
  },
  {
    key: 'purchases',
    label: 'Compras e fornecedores',
    description: 'Fornecedores e compras com entrada no estoque.',
    dependsOn: ['products'],
  },
  {
    key: 'quotes',
    label: 'Orçamentos',
    description: 'Orçamentos enviados por link.',
    dependsOn: ['customers', 'products'],
  },
  {
    key: 'funnel',
    label: 'Funil de clientes',
    description: 'Acompanhe cada cliente por etapa.',
    dependsOn: ['customers'],
  },
  {
    key: 'cash',
    label: 'Caixa',
    description: 'Abrir e fechar o caixa, sangria e suprimento.',
    dependsOn: ['sales'],
  },
  {
    key: 'payroll',
    label: 'Equipe e folha',
    description: 'Funcionários, pagamentos, vales e comissão.',
    dependsOn: [],
  },
  {
    key: 'reports',
    label: 'Relatórios',
    description: 'Resumo de vendas e compras por período.',
    dependsOn: ['sales'],
  },
];

const byKey = new Map(MODULES.map((m) => [m.key, m]));

export function moduleInfo(key: string): ModuleInfo | undefined {
  return byKey.get(key as ModuleKey);
}

export function isModuleKey(key: string): key is ModuleKey {
  return byKey.has(key as ModuleKey);
}

/** Módulos ativos na ordem do menu. Ignora chaves que o app ainda não conhece. */
export function activeModules(active: Iterable<string>): ModuleInfo[] {
  const set = new Set(active);
  return MODULES.filter((m) => set.has(m.key));
}

/** O que falta ligar antes de ligar `key`. */
export function missingDependencies(key: ModuleKey, active: Iterable<string>): ModuleInfo[] {
  const set = new Set(active);
  return (byKey.get(key)?.dependsOn ?? []).filter((d) => !set.has(d)).map((d) => byKey.get(d)!);
}

/** Módulos ativos que dependem de `key` (precisam ser desligados antes). */
export function activeDependents(key: ModuleKey, active: Iterable<string>): ModuleInfo[] {
  const set = new Set(active);
  return MODULES.filter((m) => set.has(m.key) && m.dependsOn.includes(key));
}
