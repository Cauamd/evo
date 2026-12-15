/**
 * Suporte (F4 T12, ADR 0032): prazo em horas úteis, seg a sex, 9h às 18h, em America/Sao_Paulo.
 * O Brasil não tem horário de verão desde 2019: São Paulo é sempre UTC-3. O banco calcula o prazo
 * (`add_business_hours`); aqui fica a mesma conta para a tela (tempo que falta, prévia do prazo).
 */
export const BUSINESS_START = 9;
export const BUSINESS_END = 18;
const SP_OFFSET_MS = -3 * 3600_000;

/** Data "de parede" de São Paulo guardada nos campos UTC. */
const toWall = (d: Date) => new Date(d.getTime() + SP_OFFSET_MS);
const fromWall = (d: Date) => new Date(d.getTime() - SP_OFFSET_MS);

const isBusinessDayWall = (w: Date) => w.getUTCDay() !== 0 && w.getUTCDay() !== 6;

function nextBusinessWall(w0: Date): Date {
  const w = new Date(w0);
  for (let i = 0; i < 14; i++) {
    if (isBusinessDayWall(w)) {
      if (w.getUTCHours() < BUSINESS_START) {
        w.setUTCHours(BUSINESS_START, 0, 0, 0);
        return w;
      }
      if (w.getUTCHours() < BUSINESS_END) return w;
    }
    w.setUTCDate(w.getUTCDate() + 1);
    w.setUTCHours(BUSINESS_START, 0, 0, 0);
  }
  return w;
}

export function isBusinessHour(d: Date): boolean {
  const w = toWall(d);
  return (
    isBusinessDayWall(w) && w.getUTCHours() >= BUSINESS_START && w.getUTCHours() < BUSINESS_END
  );
}

/** Soma horas úteis: aberto na sexta às 17h com 2h úteis vence segunda às 10h. */
export function addBusinessHours(from: Date, hours: number): Date {
  let w = nextBusinessWall(toWall(from));
  let left = Math.max(0, hours) * 60;
  for (;;) {
    const end = new Date(w);
    end.setUTCHours(BUSINESS_END, 0, 0, 0);
    const avail = (end.getTime() - w.getTime()) / 60000;
    if (left <= avail) return fromWall(new Date(w.getTime() + left * 60000));
    left -= avail;
    w = nextBusinessWall(end);
  }
}

/** Minutos úteis que faltam até o prazo (0 = venceu). */
export function businessMinutesLeft(now: Date, due: Date): number {
  if (now >= due) return 0;
  const dueW = toWall(due);
  let w = nextBusinessWall(toWall(now));
  let total = 0;
  while (w < dueW) {
    const end = new Date(w);
    end.setUTCHours(BUSINESS_END, 0, 0, 0);
    const stop = end < dueW ? end : dueW;
    total += Math.max(0, (stop.getTime() - w.getTime()) / 60000);
    if (stop === dueW) break;
    w = nextBusinessWall(end);
  }
  return Math.round(total);
}

/** "faltam 1h20 úteis", "venceu". */
export function supportDueText(now: Date, due: Date | null): string {
  if (!due) return 'sem prazo garantido';
  const m = businessMinutesLeft(now, due);
  if (m <= 0) return 'prazo vencido';
  const h = Math.floor(m / 60);
  const r = m % 60;
  return `faltam ${h ? `${h}h` : ''}${h && r ? String(r).padStart(2, '0') : !h ? `${r} min` : ''} úteis`;
}

export type SupportPlan = 'essencial' | 'pro' | 'completo' | 'deluxe';

/** Prazo do plano em horas úteis (null = sem prazo garantido). */
export function supportResponseHours(plan: SupportPlan): number | null {
  return plan === 'deluxe' ? 2 : plan === 'completo' ? 8 : plan === 'pro' ? 24 : null;
}

export type TicketStatus = 'open' | 'answered' | 'resolved';
export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  open: 'Aguardando o Evo',
  answered: 'Respondido',
  resolved: 'Resolvido',
};

export interface SupportTicket {
  id: string;
  number: number;
  subject: string;
  description: string;
  attachmentPath: string | null;
  responseHours: number | null;
  dueAt: string | null;
  status: TicketStatus;
  lastReplyAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface SupportReply {
  id: string;
  author: 'customer' | 'evo';
  body: string;
  createdAt: string;
}

export const SUPPORT_LIMITS = {
  subject: [3, 120],
  description: [10, 4000],
  reply: [1, 4000],
  attachmentBytes: 5 * 1024 * 1024,
} as const;
export const SUPPORT_ATTACHMENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'text/plain',
] as const;

export function ticketProblem(
  subject: string,
  description: string,
): { subject?: string; description?: string } {
  const e: { subject?: string; description?: string } = {};
  const s = subject.trim().length;
  const d = description.trim().length;
  if (s < SUPPORT_LIMITS.subject[0]) e.subject = 'Escreva o assunto.';
  else if (s > SUPPORT_LIMITS.subject[1]) e.subject = 'Use até 120 caracteres.';
  if (d < SUPPORT_LIMITS.description[0])
    e.description = 'Conte um pouco mais (pelo menos 10 caracteres).';
  else if (d > SUPPORT_LIMITS.description[1]) e.description = 'Use até 4.000 caracteres.';
  return e;
}

/** Nome seguro para o anexo no Storage: <empresa>/<hora>-<nome>. */
export function supportAttachmentPath(
  companyId: string,
  fileName: string,
  now = Date.now(),
): string {
  const base =
    fileName
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(-90) || 'anexo';
  return `${companyId}/${now.toString(36)}-${base}`;
}

/** Implantação (Deluxe): passos que se marcam sozinhos pelo que já existe no sistema. */
export type DeployStep =
  'dados' | 'planilha' | 'equipe' | 'marca' | 'cobranca' | 'site' | 'treinamento';
export const DEPLOY_STEPS: {
  id: DeployStep;
  title: string;
  text: string;
  href: string;
  cta: string;
}[] = [
  {
    id: 'dados',
    title: 'Dados da empresa',
    text: 'CNPJ ou CPF e telefone em Configurações.',
    href: '/configuracoes',
    cta: 'Preencher',
  },
  {
    id: 'planilha',
    title: 'Produtos e clientes',
    text: 'Cadastre ou importe a sua planilha.',
    href: '/importar',
    cta: 'Importar',
  },
  {
    id: 'equipe',
    title: 'Equipe',
    text: 'Convide quem trabalha com você e escolha o que cada um vê.',
    href: '/configuracoes',
    cta: 'Convidar',
  },
  {
    id: 'marca',
    title: 'Sua marca',
    text: 'Logo e cores no sistema e no recibo.',
    href: '/perfil?aba=personalizacao',
    cta: 'Personalizar',
  },
  {
    id: 'cobranca',
    title: 'Cobrança',
    text: 'Ligue a sua conta Asaas para Pix e boleto com baixa sozinha.',
    href: '/configuracoes?aba=cobranca',
    cta: 'Conectar',
  },
  {
    id: 'site',
    title: 'Seu site',
    text: 'Monte e publique a página do negócio.',
    href: '/site',
    cta: 'Montar site',
  },
  {
    id: 'treinamento',
    title: 'Treinamento de 1h',
    text: 'Marque um horário com a equipe do Evo.',
    href: '/implantacao#treinamento',
    cta: 'Agendar',
  },
];

export type TrainingStatus = 'requested' | 'confirmed' | 'done' | 'canceled';
export const TRAINING_STATUS_LABEL: Record<TrainingStatus, string> = {
  requested: 'Pedido enviado',
  confirmed: 'Confirmado',
  done: 'Feito',
  canceled: 'Cancelado',
};
export const TRAINING_TIMES = [
  '09:00',
  '10:00',
  '11:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
] as const;

/** Dia útil a partir de amanhã, em até 60 dias (mesma regra do banco). `day` em aaaa-mm-dd. */
export function trainingDayProblem(day: string, today: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return 'Escolha o dia.';
  const d = new Date(`${day}T12:00:00Z`);
  const t = new Date(`${today}T12:00:00Z`);
  const diff = Math.round((d.getTime() - t.getTime()) / 86400000);
  if (diff < 1 || diff > 60) return 'Escolha um dia a partir de amanhã, em até 60 dias.';
  if (d.getUTCDay() === 0 || d.getUTCDay() === 6) return 'Escolha um dia útil (segunda a sexta).';
  return null;
}
