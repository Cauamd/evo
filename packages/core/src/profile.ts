/** Perfil do negócio (companies.segment e colunas do perfil). Regra pura: opções, vocabulário e validação. */
import { z } from 'zod';

export const BUSINESS_TYPES = [
  { value: 'commerce', label: 'Comércio / loja' },
  { value: 'services', label: 'Serviços' },
  { value: 'food', label: 'Alimentação' },
  { value: 'beauty', label: 'Beleza e saúde' },
  { value: 'repair', label: 'Oficina / técnico' },
  { value: 'production', label: 'Produção / artesanato' },
  { value: 'autonomous', label: 'Autônomo / freelancer' },
  { value: 'resale', label: 'Revenda' },
  { value: 'other', label: 'Outro' },
] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number]['value'];

export const SALES_CHANNELS = [
  { value: 'counter', label: 'No balcão', hint: 'O cliente vem até mim' },
  { value: 'social', label: 'WhatsApp / Instagram', hint: 'Converso e fecho pelo celular' },
  { value: 'online', label: 'Online', hint: 'Loja virtual, site ou marketplace' },
  { value: 'order', label: 'Por encomenda', hint: 'Faço sob pedido, com prazo' },
] as const;
export type SalesChannel = (typeof SALES_CHANNELS)[number]['value'];

export const TEAM_SIZES = [
  { value: 'solo', label: 'Só eu', hint: 'Eu cuido de tudo' },
  { value: '1-3', label: '1 a 3 pessoas', hint: 'Tenho ajuda' },
  { value: '4-plus', label: '4 ou mais', hint: 'Já é uma equipe' },
] as const;
export type TeamSize = (typeof TEAM_SIZES)[number]['value'];

export const PAINS = [
  { value: 'stock', label: 'Controlar estoque' },
  { value: 'profit', label: 'Saber o lucro' },
  { value: 'collect', label: 'Cobrar clientes' },
  { value: 'contacts', label: 'Organizar contatos' },
  { value: 'team', label: 'Pagar a equipe' },
] as const;
export type Pain = (typeof PAINS)[number]['value'];

export type CustomerTerm = 'auto' | 'cliente' | 'paciente' | 'aluno';

const vals = <T extends readonly { value: string }[]>(a: T) => a.map((x) => x.value) as unknown as [T[number]['value'], ...T[number]['value'][]];

export const businessProfileSchema = z
  .object({
    segment: z.enum(vals(BUSINESS_TYPES), { message: 'Escolha o tipo de trabalho.' }),
    segmentOther: z.string().trim().max(60, 'Use até 60 letras.'),
    salesChannels: z.array(z.enum(vals(SALES_CHANNELS))).min(1, 'Marque pelo menos um jeito de vender.'),
    teamSize: z.enum(vals(TEAM_SIZES), { message: 'Escolha o tamanho do time.' }),
    pains: z.array(z.enum(vals(PAINS))).min(1, 'Marque pelo menos uma.'),
    customerTerm: z.enum(['auto', 'cliente', 'paciente', 'aluno']),
  })
  .refine((v) => v.segment !== 'other' || v.segmentOther.length >= 2, {
    path: ['segmentOther'],
    message: 'Conte em poucas palavras o que você faz.',
  });
export type BusinessProfileValues = z.infer<typeof businessProfileSchema>;

export interface Vocabulary {
  customer: string;
  customers: string;
  product: string;
  products: string;
}

const SERVICE_TYPES: BusinessType[] = ['services', 'beauty', 'autonomous', 'repair'];

/** Como chamar as coisas na tela: cliente/paciente/aluno e produto/serviço. */
export function vocabulary(segment: string | null | undefined, term: CustomerTerm = 'auto'): Vocabulary {
  const servico = SERVICE_TYPES.includes(segment as BusinessType);
  const t = term === 'auto' ? 'cliente' : term;
  return {
    customer: t,
    customers: t === 'cliente' ? 'clientes' : t === 'paciente' ? 'pacientes' : 'alunos',
    product: servico ? 'serviço' : 'produto',
    products: servico ? 'serviços' : 'produtos',
  };
}

const capitaliza = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Troca "Clientes" e "Produtos" de um rótulo de menu ou título pelo vocabulário do negócio. Outros rótulos passam direto. */
export function vocabLabel(label: string, v: Vocabulary): string {
  if (label === 'Clientes') return capitaliza(v.customers);
  if (label === 'Cliente') return capitaliza(v.customer);
  if (label === 'Produtos') return capitaliza(v.products);
  return label;
}

export type ShortcutId = 'stock' | 'profit' | 'collect' | 'contacts' | 'team';

export interface ProfileShortcut {
  id: ShortcutId;
  title: string;
  text: string;
  /** Rota da web (o app usa a mesma, sem /dashboard). */
  href: string;
}

/**
 * Atalhos "para o seu momento": um por dor marcada no perfil, só se o módulo que resolve a dor estiver ligado.
 * Máximo de três, na ordem em que a pessoa marcou.
 */
export function profileShortcuts(pains: readonly string[], modules: readonly string[], v: Vocabulary): ProfileShortcut[] {
  const tem = (m: string) => modules.includes(m);
  const todos: Record<ShortcutId, ProfileShortcut | null> = {
    stock: tem('stock') ? { id: 'stock', title: 'O que repor', text: 'Veja o que está acabando.', href: '/estoque?aba=repor' } : null,
    profit: tem('reports') && tem('purchases') ? { id: 'profit', title: 'Saber o lucro', text: 'Vendas, custos e lucro do mês.', href: '/relatorio-vendas' } : null,
    collect: tem('sales') ? { id: 'collect', title: 'Quem ainda vai pagar', text: `Cobre os ${v.customers} com valor em aberto.`, href: '/receber' } : null,
    contacts: tem('customers') ? { id: 'contacts', title: `Organizar os ${v.customers}`, text: `Veja e complete o cadastro dos ${v.customers}.`, href: '/clientes' } : null,
    team: tem('payroll') ? { id: 'team', title: 'Pagar a equipe', text: 'Folha e comissões do mês.', href: '/equipe' } : null,
  };
  const out: ProfileShortcut[] = [];
  for (const p of pains) {
    const s = todos[p as ShortcutId];
    if (s && !out.some((o) => o.id === s.id)) out.push(s);
    if (out.length === 3) break;
  }
  return out;
}
