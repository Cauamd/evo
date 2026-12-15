/**
 * Fonte única dos planos do Evo (ADR 0018). Preços, níveis por módulo, recursos (cada um com plano
 * mínimo) e limites. O banco (`plan_features`, `plan_limits`, `plan_module_levels`) guarda a mesma
 * tabela e um teste confere que as duas batem. Telas só mostram; quem decide é o banco.
 */

export const PLAN_IDS = ['essencial', 'pro', 'completo', 'deluxe'] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export type BillingCycle = 'monthly' | 'yearly';
export type ModuleLevel = 'basico' | 'intermediario' | 'avancado';
export type LimitKind = 'products' | 'customers' | 'sales' | 'users' | 'units';

export const EVO_CONTACT = {
  whatsapp: '5514991121573',
  whatsappLabel: '(14) 99112-1573',
  email: 'evo.com.br@gmail.com',
};

export function evoWhatsAppLink(message: string): string {
  return `https://wa.me/${EVO_CONTACT.whatsapp}?text=${encodeURIComponent(message)}`;
}

export const LEVEL_LABEL: Record<ModuleLevel, string> = { basico: 'Básico', intermediario: 'Intermediário', avancado: 'Avançado' };
const LEVEL_RANK: Record<ModuleLevel, number> = { basico: 1, intermediario: 2, avancado: 3 };
export const levelAtLeast = (have: ModuleLevel | null | undefined, need: ModuleLevel): boolean =>
  !!have && LEVEL_RANK[have] >= LEVEL_RANK[need];

export const PLAN_LABEL: Record<PlanId, string> = { essencial: 'Essencial', pro: 'Pro', completo: 'Completo', deluxe: 'Deluxe' };
export const planRank = (p: PlanId): number => PLAN_IDS.indexOf(p) + 1;
export const planAtLeast = (have: PlanId, need: PlanId): boolean => planRank(have) >= planRank(need);

/** Módulos com nível por plano. Chaves iguais às de `company_modules`. */
export const LEVELED_MODULES = [
  'dashboard', 'customers', 'products', 'sales', 'funnel', 'purchases', 'stock', 'cash', 'payroll', 'reports',
] as const;
export type LeveledModule = (typeof LEVELED_MODULES)[number];

export interface PlanInfo {
  id: PlanId;
  name: string;
  audience: string;
  /** Valores em centavos. Essencial = 0. */
  priceCents: Record<BillingCycle, number>;
  levels: Partial<Record<LeveledModule, ModuleLevel>>;
  /** null = sem limite */
  limits: Record<LimitKind, number | null>;
  highlight?: string;
}

const at = (level: ModuleLevel, mods: readonly LeveledModule[]) =>
  Object.fromEntries(mods.map((m) => [m, level])) as Partial<Record<LeveledModule, ModuleLevel>>;
const PRO_MODULES = LEVELED_MODULES.filter((m) => m !== 'payroll');

export const PLANS: readonly PlanInfo[] = [
  {
    id: 'essencial',
    name: 'Essencial',
    audience: 'Para conhecer o Evo e organizar as primeiras vendas.',
    priceCents: { monthly: 0, yearly: 0 },
    levels: at('basico', ['dashboard', 'customers', 'products', 'sales']),
    limits: { products: 20, customers: 10, sales: 15, users: 1, units: 1 },
    highlight: 'Grátis para sempre',
  },
  {
    id: 'pro',
    name: 'Pro',
    audience: 'Para quem quer o negócio inteiro num lugar só.',
    priceCents: { monthly: 4990, yearly: 49900 },
    levels: at('basico', PRO_MODULES),
    limits: { products: null, customers: null, sales: null, users: 1, units: 1 },
  },
  {
    id: 'completo',
    name: 'Completo',
    audience: 'Para quem vende todo dia e já tem gente ajudando.',
    priceCents: { monthly: 10990, yearly: 109900 },
    levels: { ...at('basico', LEVELED_MODULES), sales: 'intermediario', purchases: 'intermediario' },
    limits: { products: null, customers: null, sales: null, users: 3, units: 1 },
    highlight: 'Mais popular',
  },
  {
    id: 'deluxe',
    name: 'Deluxe',
    audience: 'Tudo no máximo, com implantação feita pelo Evo.',
    priceCents: { monthly: 18990, yearly: 189900 },
    levels: at('avancado', LEVELED_MODULES),
    limits: { products: null, customers: null, sales: null, users: null, units: 2 },
    highlight: 'Mais completo',
  },
];

export const planById = (id: PlanId): PlanInfo => PLANS.find((p) => p.id === id)!;

export interface PlanFeature {
  id: string;
  name: string;
  benefit: string;
  minPlan: PlanId;
}

export const FEATURES: readonly PlanFeature[] = [
  { id: 'sem-limites', name: 'Sem limite de cadastros e vendas', benefit: 'Cadastre e venda quanto quiser.', minPlan: 'pro' },
  { id: 'dashboard-completo', name: 'Dashboard completo', benefit: 'Lucro, estoque e caixa no painel.', minPlan: 'pro' },
  { id: 'backup-nuvem', name: 'Backup na nuvem', benefit: 'Troque de aparelho sem perder nada.', minPlan: 'pro' },
  { id: 'exportar-excel', name: 'Exportar para Excel', benefit: 'Leve seus números para a planilha.', minPlan: 'pro' },
  { id: 'recibo-sem-marca', name: 'Recibos sem marca d\'água', benefit: 'Recibos só com o nome do seu negócio.', minPlan: 'pro' },
  { id: 'suporte-email', name: 'Suporte por e-mail', benefit: 'Dúvida? O Evo responde por e-mail.', minPlan: 'pro' },
  { id: 'orcamento-link', name: 'Orçamento por link', benefit: 'O cliente aprova o orçamento pelo celular.', minPlan: 'completo' },
  { id: 'contas-pagar', name: 'Contas a pagar', benefit: 'Nenhum boleto de fornecedor esquecido.', minPlan: 'completo' },
  { id: 'equipe-basica', name: 'Equipe: agenda, recibo e comissão', benefit: 'Saiba quanto pagar e quando, com recibo.', minPlan: 'completo' },
  { id: 'perfis-acesso', name: '3 usuários com perfis de acesso', benefit: 'Cada um vê só o que precisa.', minPlan: 'completo' },
  { id: 'landing-basica', name: 'Landing page Básica', benefit: 'Uma página do seu negócio com botão de WhatsApp.', minPlan: 'completo' },
  { id: 'exportar-pdf', name: 'Exportar em PDF', benefit: 'Relatórios prontos para enviar ou imprimir.', minPlan: 'completo' },
  { id: 'suporte-whatsapp', name: 'Suporte no WhatsApp', benefit: 'Atendimento em horário comercial.', minPlan: 'completo' },
  { id: 'cobranca', name: 'Cobrança Pix, boleto e cartão', benefit: 'Cobre seus clientes por Pix e dá baixa sozinho.', minPlan: 'deluxe' },
  { id: 'conciliacao', name: 'Conciliação de extrato (OFX/CSV)', benefit: 'Bata o extrato do banco com as vendas.', minPlan: 'deluxe' },
  { id: 'pagamento-equipe-pix', name: 'Pagamento da equipe por Pix', benefit: 'Pague a equipe pelo Evo, só com o seu ok.', minPlan: 'deluxe' },
  { id: 'dre-fluxo', name: 'DRE e fluxo de caixa', benefit: 'Veja se o mês fechou no azul.', minPlan: 'deluxe' },
  { id: 'usuarios-ilimitados', name: 'Usuários ilimitados', benefit: 'A equipe toda usando, sem pagar por pessoa.', minPlan: 'deluxe' },
  { id: 'filiais', name: '2 unidades com visão consolidada', benefit: 'Duas lojas, um painel só.', minPlan: 'deluxe' },
  { id: 'marca-propria', name: 'Marca própria', benefit: 'Seu logo e suas cores no sistema e nos recibos.', minPlan: 'deluxe' },
  { id: 'lembretes-whatsapp', name: 'Lembretes de cobrança no WhatsApp', benefit: 'O Evo lembra o cliente por você.', minPlan: 'deluxe' },
  { id: 'backup-diario', name: 'Backup diário e histórico de alterações', benefit: 'Volte atrás em qualquer mudança.', minPlan: 'deluxe' },
  { id: 'landing-dominio', name: 'Landing com domínio próprio', benefit: 'Seu site no seu endereço.', minPlan: 'deluxe' },
  { id: 'implantacao', name: 'Implantação com 1h de treinamento', benefit: 'O Evo configura tudo junto com você.', minPlan: 'deluxe' },
  { id: 'suporte-prioritario', name: 'Suporte prioritário', benefit: 'Resposta em até 2h úteis.', minPlan: 'deluxe' },
];

export const hasFeature = (plan: PlanId, featureId: string): boolean => {
  const f = FEATURES.find((x) => x.id === featureId);
  return !!f && planAtLeast(plan, f.minPlan);
};

export const levelFor = (plan: PlanId, module: LeveledModule): ModuleLevel | null => planById(plan).levels[module] ?? null;
export const hasModuleLevel = (plan: PlanId, module: LeveledModule, need: ModuleLevel = 'basico'): boolean =>
  levelAtLeast(levelFor(plan, module), need);

/** Plano mais barato que libera o módulo no nível pedido (modal "Liberar"). */
export function minPlanForModule(module: LeveledModule, need: ModuleLevel = 'basico'): PlanId {
  return (PLANS.find((p) => levelAtLeast(p.levels[module], need)) ?? planById('deluxe')).id;
}

export const LIMIT_LABEL: Record<LimitKind, { one: string; many: string; per?: string }> = {
  products: { one: 'produto', many: 'produtos' },
  customers: { one: 'cliente', many: 'clientes' },
  sales: { one: 'venda', many: 'vendas', per: 'por mês' },
  users: { one: 'usuário', many: 'usuários' },
  units: { one: 'unidade', many: 'unidades' },
};

export interface LimitCheck {
  ok: boolean;
  limit: number | null;
  used: number;
  remaining: number;
}

/** Pode criar mais um? `used` é quanto já existe agora. O banco confere de novo. */
export function checkLimit(plan: PlanId, kind: LimitKind, used: number): LimitCheck {
  const limit = planById(plan).limits[kind];
  if (limit === null) return { ok: true, limit, used, remaining: Number.POSITIVE_INFINITY };
  return { ok: used < limit, limit, used, remaining: Math.max(0, limit - used) };
}

export function limitText(limit: number | null, kind: LimitKind): string {
  const l = LIMIT_LABEL[kind];
  if (limit === null) return `${l.many[0]!.toUpperCase()}${l.many.slice(1)} ilimitados`;
  return `${limit} ${limit === 1 ? l.one : l.many}${l.per ? ` ${l.per}` : ''}`;
}

/** Erro do banco (53400) vira o tipo de limite que a tela explica. */
export function parseLimitError(error: { code?: string; hint?: string | null } | null | undefined): LimitKind | null {
  if (!error || error.code !== '53400') return null;
  const hint = error.hint ?? '';
  return (['products', 'customers', 'sales', 'users', 'units'] as const).find((k) => k === hint) ?? null;
}

export function planPriceLabel(plan: PlanInfo, cycle: BillingCycle = 'monthly'): string {
  const cents = plan.priceCents[cycle];
  if (cents === 0) return 'Grátis';
  const v = (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });
  return cycle === 'monthly' ? `R$ ${v}/mês` : `R$ ${v}/ano`;
}

/** Meses grátis que o anual dá em relação a 12 mensalidades. */
export function freeMonths(plan: PlanInfo): number {
  return plan.priceCents.monthly === 0 ? 0 : Math.round((plan.priceCents.monthly * 12 - plan.priceCents.yearly) / plan.priceCents.monthly);
}

export function planWhatsAppMessage(plan: PlanInfo, cycle: BillingCycle): string {
  return `Olá! Quero assinar o plano ${plan.name} do Evo no ciclo ${cycle === 'monthly' ? 'mensal' : 'anual'} (${planPriceLabel(plan, cycle)}).`;
}
