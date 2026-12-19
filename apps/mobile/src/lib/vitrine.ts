import { FEATURES, levelAtLeast, levelFor, type LeveledModule, type ModuleLevel, type PlanId, type PlanInfo } from '@evo/core';

/**
 * Textos de vitrine dos planos (o que aparece em Planos, no aviso de "Liberar" e em Meu site).
 * Preço, limites, níveis e recursos vêm de `@evo/core`; quem libera ou trava é o banco.
 */

export type NivelSite = 'basica' | 'intermediaria' | 'completa';
export const NIVEIS_SITE: readonly NivelSite[] = ['basica', 'intermediaria', 'completa'];
export const ROTULO_SITE: Record<NivelSite, string> = { basica: 'Básica', intermediaria: 'Intermediária', completa: 'Avançada' };

/** Desconto (%) na landing page por plano. */
const DESCONTO_SITE: Partial<Record<PlanId, Partial<Record<NivelSite, number>>>> = {
  completo: { basica: 20 },
  deluxe: { basica: 35, intermediaria: 25, completa: 20 },
};
export const descontoSite = (plano: PlanId, nivel: NivelSite): number => DESCONTO_SITE[plano]?.[nivel] ?? 0;

export const RESUMO_PLANO: Record<PlanId, string> = {
  essencial: 'Dashboard simples, clientes, produtos e vendas',
  pro: '8 módulos no Básico + Estoque e Caixa simples',
  completo: 'Vendas e Compras no Intermediário + Equipe básica',
  deluxe: 'Todos os módulos no nível Avançado',
};

export interface Oferta {
  id: string;
  nome: string;
  descricao: string;
  modulos: LeveledModule[];
  /** O que cada nível entrega. */
  niveis?: Partial<Record<ModuleLevel, string>>;
}

export const OFERTAS: readonly Oferta[] = [
  { id: 'dashboard', nome: 'Dashboard', descricao: 'Seu caixa do mês e do ano num relance.', modulos: ['dashboard'] },
  { id: 'clientes', nome: 'Clientes', descricao: 'Cada cliente com contato e histórico.', modulos: ['customers'] },
  { id: 'produtos', nome: 'Produtos', descricao: 'Preços, custo e lucro de cada item.', modulos: ['products'] },
  {
    id: 'vendas',
    nome: 'Vendas',
    descricao: 'Registre vendas e baixe o estoque sozinho.',
    modulos: ['sales'],
    niveis: { basico: 'Registro de vendas, a receber e lucro', intermediario: 'Orçamento por link para o cliente aprovar', avancado: 'Cobrança Pix, boleto e cartão com baixa automática' },
  },
  { id: 'funil', nome: 'Funil de clientes', descricao: 'Veja quem está conversando e quem já fechou.', modulos: ['funnel'] },
  {
    id: 'compras',
    nome: 'Compras e fornecedores',
    descricao: 'Compras, entrada no estoque e onde comprar cada item.',
    modulos: ['purchases'],
    niveis: { basico: 'Registro de compras e entrada no estoque', intermediario: 'Contas a pagar com vencimento', avancado: 'Conciliação com o extrato do banco' },
  },
  {
    id: 'estoque-caixa',
    nome: 'Estoque + Caixa',
    descricao: 'Movimentações, abertura e fechamento de caixa.',
    modulos: ['stock', 'cash'],
    niveis: { basico: 'Movimentações, baixa automática e caixa simples', avancado: 'Fechamento com diferença, inventário, alertas e histórico por produto' },
  },
  {
    id: 'equipe',
    nome: 'Equipe e pagamentos',
    descricao: 'Funcionários, comissão, vales e agenda de pagamento.',
    modulos: ['payroll'],
    niveis: { basico: 'Cadastro, agenda, recibo e comissão', avancado: 'Tudo do Básico, com usuários ilimitados' },
  },
  { id: 'relatorios', nome: 'Relatórios', descricao: 'Vendas e compras por período, com exportação.', modulos: ['reports'] },
];

export const ofertaDoModulo = (m: LeveledModule): Oferta | undefined => OFERTAS.find((o) => o.modulos.includes(m));

/** Nível de um item num plano: o menor entre os módulos que ele cobre (nulo = fora do plano). */
export function nivelDaOferta(plano: PlanId, oferta: Oferta): ModuleLevel | null {
  const niveis = oferta.modulos.map((m) => levelFor(plano, m));
  return niveis.reduce<ModuleLevel | null>((menor, n) => (!menor || !n ? null : levelAtLeast(n, menor) ? menor : n), niveis[0] ?? null);
}

/** Recursos que o plano traz de novo em relação ao anterior. */
export const novidadesDo = (plano: PlanId) => FEATURES.filter((f) => f.minPlan === plano);

/** Onde cada recurso mora no app ("ver como fica"). */
export const ROTA_DO_RECURSO: Readonly<Record<string, string>> = {
  cobranca: '/cobrancas',
  'lembretes-whatsapp': '/cobrancas/lembretes',
  conciliacao: '/conciliacao',
  'dre-fluxo': '/financeiro',
  'usuarios-ilimitados': '/equipe?aba=acessos',
  filiais: '/unidades',
  'marca-propria': '/marca',
  'backup-diario': '/historico',
  implantacao: '/implantacao',
  'suporte-prioritario': '/suporte',
};

export const SITE_DESCRICAO = 'Uma página na internet para o seu negócio, com botão de WhatsApp.';
export const SITE_NIVEIS: Record<NivelSite, string> = {
  basica: '1 página com seus serviços, fotos e WhatsApp',
  intermediaria: 'Seções extras, depoimentos e formulário de contato',
  completa: 'Várias seções, galeria, catálogo e domínio próprio configurado',
};

export const SITE_MODELOS = [
  { id: 'aurora', nome: 'Aurora', estilo: 'Claro e minimalista', cores: ['#EAEDFE', '#5F63F2'] },
  { id: 'noturno', nome: 'Noturno', estilo: 'Escuro e elegante', cores: ['#12143A', '#8FA8FF'] },
  { id: 'feira', nome: 'Feira', estilo: 'Colorido, para comércio', cores: ['#FFE8C7', '#F28C38'] },
  { id: 'salao', nome: 'Salão', estilo: 'Suave, para beleza', cores: ['#FBE4EC', '#C04A7A'] },
  { id: 'oficina', nome: 'Oficina', estilo: 'Forte, para serviços técnicos', cores: ['#E6E9EF', '#2D3748'] },
  { id: 'sabor', nome: 'Sabor', estilo: 'Quente, para alimentação', cores: ['#FFF1E0', '#C2410C'] },
] as const;

export const planoAnual = (p: PlanInfo): number => Math.round(p.priceCents.yearly / 12);
