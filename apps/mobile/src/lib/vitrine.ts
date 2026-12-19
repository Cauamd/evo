import { FEATURES, levelAtLeast, levelFor, planById, type LeveledModule, type ModuleLevel, type PlanId, type PlanInfo } from '@evo/core';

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

/** A página do negócio é montada pela Evo pelo WhatsApp: o plano dá desconto (ADR 0035). */
const TEXTO_PROPRIO: Readonly<Record<string, { name: string; benefit: string }>> = {
  'landing-basica': { name: '20% de desconto na página Básica', benefit: 'A Evo monta a página do seu negócio com você, mais barato.' },
  'landing-dominio': { name: 'Até 35% de desconto na página do negócio', benefit: '35% na Básica, 25% na Intermediária e 20% na Avançada, com domínio próprio.' },
};
/** Fora da vitrine do app: o Evo não movimenta dinheiro da equipe (ADR 0035). */
const FORA_DA_VITRINE = ['pagamento-equipe-pix'];
export const RECURSOS = FEATURES.filter((f) => !FORA_DA_VITRINE.includes(f.id)).map((f) => ({ ...f, ...TEXTO_PROPRIO[f.id] }));

/** Recursos que o plano traz de novo em relação ao anterior. */
export const novidadesDo = (plano: PlanId) => RECURSOS.filter((f) => f.minPlan === plano);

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

/** Recursos agrupados na tabela "Compare" (id do recurso em `@evo/core`). */
export const GRUPOS_RECURSOS: readonly { titulo: string; ids: readonly string[] }[] = [
  { titulo: 'Dados e acesso', ids: ['sem-limites', 'dashboard-completo', 'backup-nuvem', 'exportar-excel', 'exportar-pdf', 'perfis-acesso', 'usuarios-ilimitados', 'filiais', 'backup-diario'] },
  { titulo: 'Vendas e compras', ids: ['orcamento-link', 'contas-pagar'] },
  { titulo: 'Equipe', ids: ['equipe-basica'] },
  { titulo: 'Financeiro', ids: ['cobranca', 'conciliacao', 'dre-fluxo', 'lembretes-whatsapp'] },
  { titulo: 'Sua marca na internet', ids: ['recibo-sem-marca', 'marca-propria', 'landing-basica', 'landing-dominio'] },
  { titulo: 'Suporte', ids: ['suporte-email', 'suporte-whatsapp', 'implantacao', 'suporte-prioritario'] },
];

/** Selo de cada plano na vitrine. */
export const SELO_PLANO: Partial<Record<PlanId, string>> = { essencial: 'Grátis para sempre', completo: 'Mais popular', deluxe: 'Mais completo' };

/** Contatos públicos da Evo que a tela de Planos mostra além do WhatsApp e do e-mail. */
export const INSTAGRAM_EVO = { rotulo: '@evo_sistemas', url: 'https://instagram.com/evo_sistemas' };

export const DUVIDAS_PLANOS = [
  { p: 'O Essencial é grátis mesmo?', r: 'É. Sem cartão e sem prazo. Ele tem limites (20 produtos, 10 clientes e 15 vendas por mês) e, quando chegar neles, eu te aviso. Nada é apagado.' },
  { p: 'Posso trocar de plano depois?', r: 'Pode, quando quiser. Seus dados continuam salvos e os módulos abrem ou fecham na hora da troca.' },
  { p: 'Qual a diferença entre Básico, Intermediário e Avançado?', r: 'É o quanto cada módulo faz. Em Vendas, o Básico registra vendas; o Intermediário manda orçamento por link; o Avançado cobra por Pix, boleto ou cartão e dá baixa sozinho.' },
  { p: 'Como funciona a assinatura?', r: 'Você escolhe o plano aqui e finaliza pelo WhatsApp (Pix ou boleto, mensal ou anual). A Evo confirma o pagamento e o plano muda sozinho. Sem fidelidade no mensal.' },
  { p: 'Como funciona o suporte?', r: 'Pro: e-mail. Completo: WhatsApp em horário comercial. Deluxe: prioritário, com resposta em até 2h úteis e implantação com treinamento.' },
] as const;

/** Plano indicado pelas respostas de "Seu negócio" (a mesma conta da web). */
export function planoIndicado(p: { pains: string[]; salesChannels: string[]; teamSize: string | null }): { plano: PlanId; motivo: string } {
  const grande = p.teamSize === '4-plus';
  const equipe = p.pains.includes('team');
  if (grande && equipe) return { plano: 'deluxe', motivo: 'Com 4 pessoas ou mais, ter usuários ilimitados e a folha completa evita erro e economiza tempo.' };
  if (equipe || grande || p.salesChannels.includes('online') || p.pains.length >= 3)
    return { plano: 'completo', motivo: `Você tem gente ajudando ou vende em vários lugares: o Completo traz Equipe, ${planById('completo').limits.users} usuários e desconto na página do seu negócio.` };
  if (p.pains.some((x) => x === 'stock' || x === 'profit' || x === 'collect') || (p.teamSize && p.teamSize !== 'solo')) return { plano: 'pro', motivo: 'Sem limites, com Estoque e Caixa e todos os módulos no Básico.' };
  return { plano: 'essencial', motivo: 'Para começar a organizar clientes e vendas, o Essencial é grátis e dá conta.' };
}

/** Pedido da página do negócio: tudo o que foi respondido vira uma mensagem de WhatsApp. */
export interface PedidoSite {
  nivel: NivelSite;
  modelo: string;
  nome: string;
  segmento: string;
  slogan: string;
  sobre: string;
  whatsapp: string;
  instagram: string;
  horario: string;
  endereco: string;
  destaques: string[];
  observacoes: string;
}
export const PEDIDO_SITE_VAZIO: PedidoSite = { nivel: 'basica', modelo: 'aurora', nome: '', segmento: '', slogan: '', sobre: '', whatsapp: '', instagram: '', horario: '', endereco: '', destaques: [], observacoes: '' };

export function mensagemSite(plano: PlanId, rotuloPlano: string, p: PedidoSite, nomesDestaque: string[]): string {
  const m = SITE_MODELOS.find((x) => x.id === p.modelo) ?? SITE_MODELOS[0];
  const off = descontoSite(plano, p.nivel);
  const linhas: [string, string][] = [
    ['Plano', rotuloPlano],
    ['Landing', `${ROTULO_SITE[p.nivel]}${off ? ` (${off}% de desconto pelo plano)` : ''}`],
    ['Modelo', `${m.nome} (${m.estilo})`],
    ['Nome do negócio', p.nome],
    ['O que faz / vende', p.segmento],
    ['Slogan', p.slogan],
    ['Sobre', p.sobre],
    ['WhatsApp do botão', p.whatsapp],
    ['Instagram', p.instagram],
    ['Horário', p.horario],
    ['Endereço', p.endereco],
    ['Produtos em destaque', nomesDestaque.join(', ')],
    ['Observações', p.observacoes],
  ];
  return `Olá! Quero montar minha landing page com a Evo.\n\n${linhas.filter(([, v]) => v.trim()).map(([k, v]) => `*${k}:* ${v.trim()}`).join('\n')}`;
}
