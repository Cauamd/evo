import { PLANS as CORE_PLANS, type BillingCycle } from "@evo/core";

export type ModuleLevel = "basico" | "intermediario" | "avancado";
export type PlanId = "teste" | "essencial" | "pro" | "completo" | "deluxe";
/** Itens do menu que a página de planos apresenta (só vitrine; o acesso usa as chaves de company_modules). */
export type ModuleId =
  | "dashboard" | "clientes" | "produtos" | "vendas" | "funil" | "fornecedores"
  | "compras" | "estoque" | "caixa" | "equipe" | "relatorio-vendas" | "relatorio-compras";

/**
 * Vitrine dos planos: textos, selos, níveis e recursos como aparecem em /planos e nos bloqueios.
 * Preço e limites vêm de @evo/core (a mesma tabela do banco); quem libera ou trava é o banco.
 */

export const EVO_CONTACT = {
  whatsapp: "5514991121573",
  whatsappLabel: "(14) 99112-1573",
  email: "evo.com.br@gmail.com",
  instagram: "@evo_sistemas",
  instagramUrl: "https://instagram.com/evo_sistemas",
};

/** Onde cada recurso mora no sistema: em /planos, o item leva à prévia (bloqueada ou não) */
export const FEATURE_HREF: Partial<Record<FeatureId, string>> = {
  cobranca: "/cobrancas",
  "lembretes-whatsapp": "/cobrancas?aba=lembretes",
  conciliacao: "/conciliacao",
  "dre-fluxo": "/financeiro",
  "pagamento-equipe-pix": "/equipe",
  "usuarios-ilimitados": "/equipe?aba=acessos",
  "perfis-acesso": "/equipe?aba=acessos",
  filiais: "/unidades",
  "marca-propria": "/perfil?aba=personalizacao",
  "backup-diario": "/configuracoes?aba=seguranca",
  "desconto-landing": "/site",
  "desconto-landing-deluxe": "/site",
  implantacao: "/implantacao",
  "suporte-prioritario": "/suporte",
};

export function evoWhatsApp(message: string) {
  return `https://wa.me/${EVO_CONTACT.whatsapp}?text=${encodeURIComponent(message)}`;
}

/* ------------------------------------------------------------------ */
/* Módulos e níveis                                                    */
/* ------------------------------------------------------------------ */

export const ALL_MODULES: ModuleId[] = [
  "dashboard",
  "clientes",
  "produtos",
  "vendas",
  "funil",
  "fornecedores",
  "compras",
  "estoque",
  "caixa",
  "equipe",
  "relatorio-vendas",
  "relatorio-compras",
];

const LEVEL_RANK: Record<ModuleLevel, number> = { basico: 1, intermediario: 2, avancado: 3 };

export const LEVEL_LABEL: Record<ModuleLevel, string> = {
  basico: "Básico",
  intermediario: "Intermediário",
  avancado: "Avançado",
};

export const atLeast = (have: ModuleLevel | undefined, need: ModuleLevel) => !!have && LEVEL_RANK[have] >= LEVEL_RANK[need];

export type LandingLevel = "basica" | "intermediaria" | "completa";

export const LANDING_LABEL: Record<LandingLevel, string> = {
  basica: "Básica",
  intermediaria: "Intermediária",
  completa: "Avançada",
};

/* ------------------------------------------------------------------ */
/* Planos (edite valores e conteúdo aqui)                              */
/* ------------------------------------------------------------------ */

/** Planos vendidos (o "teste" é só o período de avaliação) */
export type PlanTier = Exclude<PlanId, "teste">;
/** @deprecated use PlanTier */
export type PaidPlanId = PlanTier;
export type Billing = "mensal" | "anual";

/** Ordem dos planos: usada por `minPlan` (quem libera um recurso libera para os de cima) */
export const PLAN_ORDER: PlanTier[] = ["essencial", "pro", "completo", "deluxe"];
const rank = (p: PlanId) => (p === "teste" ? PLAN_ORDER.length : PLAN_ORDER.indexOf(p));
export const planAtLeast = (have: PlanId, need: PlanTier) => rank(have) >= rank(need);

export type LimitKind = "produtos" | "clientes" | "vendasMes" | "usuarios";

/** `null` = sem limite */
export type PlanLimits = Record<LimitKind, number | null>;

export const LIMIT_LABEL: Record<LimitKind, { one: string; many: string; per?: string }> = {
  produtos: { one: "produto", many: "produtos" },
  clientes: { one: "cliente", many: "clientes" },
  vendasMes: { one: "venda", many: "vendas", per: "por mês" },
  usuarios: { one: "usuário", many: "usuários" },
};

export interface Plan {
  id: PlanTier;
  name: string;
  audience: string;
  /** Valores em reais. Plano grátis = 0 */
  price: { mensal: number; anual: number };
  /** Nível de cada módulo liberado. Módulo ausente = fora do plano. */
  levels: Partial<Record<ModuleId, ModuleLevel>>;
  limits: PlanLimits;
  /** Resumo dos módulos, mostrado no card antes dos recursos novos */
  modulesSummary: string;
  /** Desconto (%) na landing page, por nível. A Evo monta a página junto com o cliente. */
  landingDiscount?: Partial<Record<LandingLevel, number>>;
  /** Selos do card. Só aparecem quando há texto. */
  badge?: string;
  cta: string;
  highlight?: boolean;
}

const allAt = (level: ModuleLevel, except: ModuleId[] = []) =>
  Object.fromEntries(ALL_MODULES.filter((m) => !except.includes(m)).map((m) => [m, level])) as Partial<Record<ModuleId, ModuleLevel>>;

const corePlan = (id: PlanTier) => CORE_PLANS.find((p) => p.id === id)!;
const corePrice = (id: PlanTier) => {
  const { monthly, yearly } = corePlan(id).priceCents;
  return { mensal: monthly / 100, anual: yearly / 100 };
};
const coreLimits = (id: PlanTier): PlanLimits => {
  const l = corePlan(id).limits;
  return { produtos: l.products, clientes: l.customers, vendasMes: l.sales, usuarios: l.users };
};

/** Ciclo da tela -> ciclo gravado no pedido de plano. */
export const billingCycle = (b: Billing): BillingCycle => (b === "anual" ? "yearly" : "monthly");

export const PLANS: Plan[] = [
  {
    id: "essencial",
    name: "Essencial",
    audience: "Para conhecer a Evo e organizar as primeiras vendas.",
    price: corePrice("essencial"),
    levels: { dashboard: "basico", clientes: "basico", produtos: "basico", vendas: "basico" },
    limits: coreLimits("essencial"),
    modulesSummary: "Dashboard simples, clientes, produtos e vendas",
    badge: "Grátis para sempre",
    cta: "Começar grátis",
  },
  {
    id: "pro",
    name: "Pro",
    audience: "Para quem quer o negócio inteiro num lugar só.",
    price: corePrice("pro"),
    levels: allAt("basico", ["equipe"]),
    limits: coreLimits("pro"),
    modulesSummary: "8 módulos no Básico + Estoque e Caixa simples",
    cta: "Quero o Pro",
  },
  {
    id: "completo",
    name: "Completo",
    audience: "Para quem vende todo dia e já tem gente ajudando.",
    price: corePrice("completo"),
    levels: { ...allAt("basico"), vendas: "intermediario", compras: "intermediario" },
    limits: coreLimits("completo"),
    modulesSummary: "Vendas e Compras no Intermediário + Equipe básica",
    landingDiscount: { basica: 20 },
    badge: "Mais popular",
    cta: "Quero o Completo",
  },
  {
    id: "deluxe",
    name: "Deluxe",
    audience: "Tudo no máximo, com implantação feita pela Evo.",
    price: corePrice("deluxe"),
    levels: allAt("avancado"),
    limits: coreLimits("deluxe"),
    modulesSummary: "Todos os módulos no nível Avançado",
    landingDiscount: { basica: 35, intermediaria: 25, completa: 20 },
    highlight: true,
    badge: "Mais completo",
    cta: "Quero o Deluxe",
  },
];

export const PLAN_LABEL: Record<PlanId, string> = {
  teste: "Teste grátis",
  essencial: "Essencial",
  pro: "Pro",
  completo: "Completo",
  deluxe: "Deluxe",
};

export const planById = (id: PlanTier) => PLANS.find((p) => p.id === id)!;
export const isFree = (plan: Plan) => plan.price.mensal === 0;

/* ------------------------------------------------------------------ */
/* Recursos com plano mínimo                                           */
/* ------------------------------------------------------------------ */

export type FeatureId =
  | "sem-limites"
  | "dashboard-completo"
  | "backup-nuvem"
  | "exportar-excel"
  | "recibo-sem-marca"
  | "suporte-email"
  | "orcamento-link"
  | "contas-pagar"
  | "equipe-basica"
  | "perfis-acesso"
  | "desconto-landing"
  | "exportar-pdf"
  | "suporte-whatsapp"
  | "cobranca"
  | "conciliacao"
  | "pagamento-equipe-pix"
  | "dre-fluxo"
  | "usuarios-ilimitados"
  | "filiais"
  | "marca-propria"
  | "lembretes-whatsapp"
  | "backup-diario"
  | "desconto-landing-deluxe"
  | "implantacao"
  | "suporte-prioritario";

export type FeatureGroup = "dados" | "vendas" | "equipe" | "financeiro" | "marca" | "suporte";

export const FEATURE_GROUP_LABEL: Record<FeatureGroup, string> = {
  dados: "Dados e acesso",
  vendas: "Vendas e compras",
  equipe: "Equipe",
  financeiro: "Financeiro",
  marca: "Sua marca na internet",
  suporte: "Suporte",
};

export interface Feature {
  id: FeatureId;
  name: string;
  /** Uma linha curta do que a pessoa ganha */
  benefit: string;
  minPlan: PlanTier;
  group: FeatureGroup;
  /** Depende de integração externa (hoje mockada) */
  integration?: "pix" | "cobranca" | "extrato" | "whatsapp" | "nuvem";
}

export const FEATURES: Feature[] = [
  // Pro
  { id: "sem-limites", name: "Sem limite de cadastros e vendas", benefit: "Cadastre e venda quanto quiser.", minPlan: "pro", group: "dados" },
  { id: "dashboard-completo", name: "Dashboard completo", benefit: "Lucro, estoque e caixa no painel.", minPlan: "pro", group: "dados" },
  { id: "backup-nuvem", name: "Backup na nuvem", benefit: "Troque de aparelho sem perder nada.", minPlan: "pro", group: "dados", integration: "nuvem" },
  { id: "exportar-excel", name: "Exportar para Excel", benefit: "Leve seus números para a planilha.", minPlan: "pro", group: "dados" },
  { id: "recibo-sem-marca", name: "Recibos sem marca d'água", benefit: "Recibos só com o nome do seu negócio.", minPlan: "pro", group: "marca" },
  { id: "suporte-email", name: "Suporte por e-mail", benefit: "Dúvida? A Evo responde por e-mail.", minPlan: "pro", group: "suporte" },
  // Completo
  { id: "orcamento-link", name: "Orçamento por link", benefit: "O cliente aprova o orçamento pelo celular.", minPlan: "completo", group: "vendas" },
  { id: "contas-pagar", name: "Contas a pagar", benefit: "Nenhum boleto de fornecedor esquecido.", minPlan: "completo", group: "vendas" },
  { id: "equipe-basica", name: "Equipe: agenda, recibo e comissão", benefit: "Saiba quanto pagar e quando, com recibo.", minPlan: "completo", group: "equipe" },
  { id: "perfis-acesso", name: "3 usuários com perfis de acesso", benefit: "Cada um vê só o que precisa.", minPlan: "completo", group: "dados" },
  { id: "desconto-landing", name: "20% de desconto na landing Básica", benefit: "A Evo monta sua página com você, mais barato.", minPlan: "completo", group: "marca" },
  { id: "exportar-pdf", name: "Exportar em PDF", benefit: "Relatórios prontos para enviar ou imprimir.", minPlan: "completo", group: "dados" },
  { id: "suporte-whatsapp", name: "Suporte no WhatsApp", benefit: "Atendimento em horário comercial.", minPlan: "completo", group: "suporte" },
  // Deluxe (exclusivos)
  { id: "cobranca", name: "Cobrança Pix, boleto e cartão", benefit: "Cobre seus clientes por Pix e dá baixa sozinho.", minPlan: "deluxe", group: "financeiro", integration: "cobranca" },
  { id: "conciliacao", name: "Conciliação de extrato (OFX/CSV)", benefit: "Bata o extrato do banco com as vendas em minutos.", minPlan: "deluxe", group: "financeiro", integration: "extrato" },
  { id: "pagamento-equipe-pix", name: "Pagamento da equipe por Pix", benefit: "Pague a equipe pela Evo, só com o seu ok.", minPlan: "deluxe", group: "equipe", integration: "pix" },
  { id: "dre-fluxo", name: "DRE e fluxo de caixa", benefit: "Veja se o mês fechou no azul e o que vem por aí.", minPlan: "deluxe", group: "financeiro" },
  { id: "usuarios-ilimitados", name: "Usuários ilimitados", benefit: "A equipe toda usando, sem pagar por pessoa.", minPlan: "deluxe", group: "dados" },
  { id: "filiais", name: "2 unidades com visão consolidada", benefit: "Duas lojas, um painel só.", minPlan: "deluxe", group: "dados" },
  { id: "marca-propria", name: "Marca própria", benefit: "Seu logo e suas cores no sistema, recibos e orçamentos.", minPlan: "deluxe", group: "marca" },
  { id: "lembretes-whatsapp", name: "Lembretes de cobrança no WhatsApp", benefit: "A Evo lembra o cliente por você, no dia certo.", minPlan: "deluxe", group: "financeiro", integration: "whatsapp" },
  { id: "backup-diario", name: "Backup diário e histórico de alterações", benefit: "Volte atrás em qualquer mudança.", minPlan: "deluxe", group: "dados", integration: "nuvem" },
  { id: "desconto-landing-deluxe", name: "Até 35% de desconto na landing page", benefit: "35% na Básica, 25% na Intermediária e 20% na Avançada.", minPlan: "deluxe", group: "marca" },
  { id: "implantacao", name: "Implantação com 1h de treinamento", benefit: "A Evo configura tudo junto com você.", minPlan: "deluxe", group: "suporte" },
  { id: "suporte-prioritario", name: "Suporte prioritário", benefit: "Resposta em até 2h úteis.", minPlan: "deluxe", group: "suporte" },
];

/** Desconto (%) do plano na landing de um nível. O teste grátis não dá desconto. */
export const landingDiscount = (plan: PlanId, level: LandingLevel) => (plan === "teste" ? 0 : (planById(plan).landingDiscount?.[level] ?? 0));

export const featureById = (id: FeatureId) => FEATURES.find((f) => f.id === id)!;

export const minPlanForFeature = (id: FeatureId): Plan => planById(featureById(id).minPlan);

/** O teste grátis libera tudo para a pessoa conhecer o sistema */
export const hasFeature = (plan: PlanId, id: FeatureId) => planAtLeast(plan, featureById(id).minPlan);

/** Recursos que um plano traz de novo em relação ao anterior */
export const featuresIntroducedIn = (plan: PlanTier) => FEATURES.filter((f) => f.minPlan === plan);

/** Recursos que um plano NÃO tem (para mostrar com cadeado) */
export const featuresMissingIn = (plan: PlanId) => FEATURES.filter((f) => !planAtLeast(plan, f.minPlan));

export const previousPlan = (plan: PlanTier): Plan | undefined => {
  const i = PLAN_ORDER.indexOf(plan);
  return i > 0 ? planById(PLAN_ORDER[i - 1]) : undefined;
};

/* ------------------------------------------------------------------ */
/* Limites                                                             */
/* ------------------------------------------------------------------ */

export function limitFor(plan: PlanId, kind: LimitKind): number | null {
  if (plan === "teste") return null;
  return planById(plan).limits[kind];
}

export interface LimitCheck {
  ok: boolean;
  limit: number | null;
  used: number;
  /** Quanto ainda cabe (Infinity quando não há limite) */
  remaining: number;
}

/** Pode criar mais um item? `used` é quanto já existe agora. */
export function checkLimit(plan: PlanId, kind: LimitKind, used: number): LimitCheck {
  const limit = limitFor(plan, kind);
  if (limit === null) return { ok: true, limit, used, remaining: Infinity };
  return { ok: used < limit, limit, used, remaining: Math.max(0, limit - used) };
}

export function limitText(limit: number | null, kind: LimitKind) {
  const l = LIMIT_LABEL[kind];
  if (limit === null) return `${l.many[0].toUpperCase()}${l.many.slice(1)} ilimitados`;
  return `${limit} ${limit === 1 ? l.one : l.many}${l.per ? ` ${l.per}` : ""}`;
}

/* ------------------------------------------------------------------ */
/* Acesso a módulos                                                    */
/* ------------------------------------------------------------------ */

/** O teste grátis libera tudo no nível Avançado para o cliente conhecer o sistema. */
const TRIAL_LEVELS = allAt("avancado");

export function levelsForPlan(plan: PlanId): Partial<Record<ModuleId, ModuleLevel>> {
  if (plan === "teste") return TRIAL_LEVELS;
  return PLANS.find((p) => p.id === plan)?.levels ?? PLANS[0].levels;
}

export function levelFor(plan: PlanId, module: ModuleId): ModuleLevel | undefined {
  return levelsForPlan(plan)[module];
}

export function modulesForPlan(plan: PlanId): ModuleId[] {
  return Object.keys(levelsForPlan(plan)) as ModuleId[];
}

export function hasModule(plan: PlanId, module: ModuleId, level: ModuleLevel = "basico") {
  return atLeast(levelFor(plan, module), level);
}

/** Plano mais barato que libera o módulo no nível pedido (para o modal "Liberar") */
export function minPlanFor(module: ModuleId, level: ModuleLevel = "basico"): Plan {
  return PLANS.find((p) => atLeast(p.levels[module], level)) ?? PLANS[PLANS.length - 1];
}

/* ------------------------------------------------------------------ */
/* Preço                                                               */
/* ------------------------------------------------------------------ */

export const money2 = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });

export const priceFor = (plan: Plan, billing: Billing) => plan.price[billing];

export function planPriceLabel(plan: Plan, billing: Billing = "mensal") {
  if (isFree(plan)) return "Grátis";
  return billing === "mensal" ? `R$ ${money2(plan.price.mensal)}/mês` : `R$ ${money2(plan.price.anual)}/ano`;
}

/** Quanto se economiza no anual em relação a 12 mensalidades */
export function yearlySavings(plan: Plan) {
  return Math.round((plan.price.mensal * 12 - plan.price.anual) * 100) / 100;
}

/** Quantas mensalidades o anual dá de presente (o selo "2 meses grátis") */
export function freeMonths(plan: Plan) {
  return isFree(plan) ? 0 : Math.round(yearlySavings(plan) / plan.price.mensal);
}

/** Quanto o anual sai por mês */
export function monthlyOnAnnual(plan: Plan) {
  return Math.round((plan.price.anual / 12) * 100) / 100;
}

export function planWhatsAppMessage(plan: Plan, billing: Billing, landingModel?: string) {
  const valor = planPriceLabel(plan, billing);
  const extra = landingModel ? ` Para a landing page, gostei do modelo ${landingModel}.` : "";
  return `Olá! Quero assinar o plano ${plan.name} da Evo no ciclo ${billing} (${valor}).${extra}`;
}

/* ------------------------------------------------------------------ */
/* Tabela comparativa e aba "Só módulos"                               */
/* ------------------------------------------------------------------ */

export interface ModuleOffer {
  id: string;
  name: string;
  description: string;
  icon: string;
  /** Módulos do sistema que este item cobre */
  modules: ModuleId[];
  /** O que cada nível entrega (aparece na tabela e no modal de liberar) */
  levels?: Partial<Record<ModuleLevel, string>>;
}

export const MODULE_OFFERS: ModuleOffer[] = [
  { id: "dashboard", name: "Dashboard", description: "Seu caixa do mês e do ano num relance.", icon: "LayoutDashboard", modules: ["dashboard"] },
  { id: "clientes", name: "Clientes", description: "Cada cliente com contato e histórico.", icon: "Users", modules: ["clientes"] },
  { id: "produtos", name: "Produtos", description: "Preços, custo e lucro de cada item.", icon: "Package", modules: ["produtos"] },
  {
    id: "vendas",
    name: "Vendas",
    description: "Registre vendas e baixe o estoque sozinho.",
    icon: "ShoppingBag",
    modules: ["vendas"],
    levels: { basico: "Registro de vendas, a receber e lucro", intermediario: "Orçamento por link para o cliente aprovar", avancado: "Cobrança Pix, boleto e cartão com baixa automática" },
  },
  { id: "funil", name: "Funil de clientes", description: "Veja quem está conversando e quem já fechou.", icon: "KanbanSquare", modules: ["funil"] },
  { id: "fornecedores", name: "Fornecedores", description: "Onde comprar cada item, com o link.", icon: "Truck", modules: ["fornecedores"] },
  {
    id: "compras",
    name: "Compras",
    description: "Compras e entrada no estoque.",
    icon: "Receipt",
    modules: ["compras"],
    levels: { basico: "Registro de compras e entrada no estoque", intermediario: "Contas a pagar com vencimento", avancado: "Conciliação com o extrato do banco" },
  },
  {
    id: "estoque-caixa",
    name: "Estoque + Caixa",
    description: "Movimentações, abertura e fechamento de caixa.",
    icon: "Boxes",
    modules: ["estoque", "caixa"],
    levels: {
      basico: "Movimentações, baixa automática e caixa simples",
      avancado: "Fechamento com diferença, inventário, alertas e histórico por produto",
    },
  },
  {
    id: "equipe",
    name: "Equipe e pagamentos",
    description: "Funcionários, comissão, vales e agenda de pagamento.",
    icon: "UsersRound",
    modules: ["equipe"],
    levels: {
      basico: "Cadastro, agenda, recibo e comissão",
      avancado: "Pagamento por Pix com aprovação, limite diário e comprovante",
    },
  },
  { id: "relatorios", name: "Relatórios", description: "Vendas e compras por período, com exportação.", icon: "FileBarChart", modules: ["relatorio-vendas", "relatorio-compras"] },
];

export const offerForModule = (m: ModuleId) => MODULE_OFFERS.find((o) => o.modules.includes(m));

/** Nível de um item da tabela num plano (o menor nível entre os módulos que ele cobre) */
export function offerLevel(plan: Plan, offer: ModuleOffer): ModuleLevel | undefined {
  const ls = offer.modules.map((m) => plan.levels[m]);
  if (ls.some((l) => !l)) return undefined;
  return ls.sort((a, b) => LEVEL_RANK[a!] - LEVEL_RANK[b!])[0];
}

/** Landing page avulsa (aba "Só módulos") */
export const LANDING_OFFER = {
  name: "Landing page",
  description: "Uma página na internet para o seu negócio, com botão de WhatsApp.",
  levels: {
    basica: "1 página com seus serviços, fotos e WhatsApp",
    intermediaria: "Seções extras, depoimentos e formulário de contato",
    completa: "Várias seções, galeria, catálogo e domínio próprio configurado",
  } satisfies Record<LandingLevel, string>,
};

/** Galeria de modelos (placeholders até a Evo enviar os modelos reais) */
export const LANDING_MODELS = [
  { id: "aurora", name: "Aurora", vibe: "Claro e minimalista", colors: ["#EAEDFE", "#5F63F2"] },
  { id: "noturno", name: "Noturno", vibe: "Escuro e elegante", colors: ["#12143A", "#8FA8FF"] },
  { id: "feira", name: "Feira", vibe: "Colorido, para comércio", colors: ["#FFE8C7", "#F28C38"] },
  { id: "salao", name: "Salão", vibe: "Suave, para beleza", colors: ["#FBE4EC", "#C04A7A"] },
  { id: "oficina", name: "Oficina", vibe: "Forte, para serviços técnicos", colors: ["#E6E9EF", "#2D3748"] },
  { id: "sabor", name: "Sabor", vibe: "Quente, para alimentação", colors: ["#FFF1E0", "#C2410C"] },
] as const;
