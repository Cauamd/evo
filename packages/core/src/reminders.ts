/**
 * Lembretes de cobrança pela fila com wa.me (F4 T8, ADR 0028): regras, modelos com variáveis e quando cada lembrete sai.
 * Os padrões são os mesmos de public.reminder_settings no banco.
 */
import { addDays } from './dates';

export type ReminderKind = 'before' | 'due' | 'after';
export const REMINDER_KIND_LABEL: Record<ReminderKind, string> = { before: 'Antes de vencer', due: 'No dia', after: 'Depois de vencer' };

export interface ReminderSettings {
  enabled: boolean;
  /** Avisar X dias antes (0 = não avisa). */
  daysBefore: number;
  onDue: boolean;
  /** Avisar Y dias depois (0 = não avisa). */
  daysAfter: number;
  /** "09:00", horário de São Paulo. */
  sendAt: string;
  templates: Record<ReminderKind, string>;
}

export const DEFAULT_REMINDER_TEMPLATES: Record<ReminderKind, string> = {
  before: 'Oi, {cliente}! Passando para lembrar que sua conta de {valor} vence em {vencimento}. Se quiser adiantar, é só pagar por aqui: {link}',
  due: 'Oi, {cliente}! Hoje vence sua conta de {valor}. Dá para pagar rapidinho pelo link: {link}',
  after: 'Oi, {cliente}, tudo bem? A conta de {valor} venceu em {vencimento} e ainda não apareceu aqui. Se já pagou, desconsidere. Link: {link}',
};

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  daysBefore: 2,
  onDue: true,
  daysAfter: 3,
  sendAt: '09:00',
  templates: DEFAULT_REMINDER_TEMPLATES,
};

export const TEMPLATE_VARS = ['{cliente}', '{valor}', '{vencimento}', '{link}'] as const;

const num = (v: unknown, min: number, max: number, padrao: number) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : padrao;
};

/** Lê settings.reminders (snake_case do banco) com os padrões no que faltar. */
export function parseReminderSettings(raw: unknown): ReminderSettings {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const t = (o.templates && typeof o.templates === 'object' ? o.templates : {}) as Record<string, unknown>;
  const tpl = (k: ReminderKind) => (typeof t[k] === 'string' && (t[k] as string).trim().length >= 10 ? (t[k] as string) : DEFAULT_REMINDER_TEMPLATES[k]);
  return {
    enabled: typeof o.enabled === 'boolean' ? o.enabled : DEFAULT_REMINDER_SETTINGS.enabled,
    daysBefore: num(o.days_before, 0, 30, DEFAULT_REMINDER_SETTINGS.daysBefore),
    onDue: typeof o.on_due === 'boolean' ? o.on_due : DEFAULT_REMINDER_SETTINGS.onDue,
    daysAfter: num(o.days_after, 0, 60, DEFAULT_REMINDER_SETTINGS.daysAfter),
    sendAt: typeof o.send_at === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(o.send_at) ? o.send_at : DEFAULT_REMINDER_SETTINGS.sendAt,
    templates: { before: tpl('before'), due: tpl('due'), after: tpl('after') },
  };
}

/** Para gravar (set_reminder_settings). */
export function reminderSettingsPayload(s: ReminderSettings) {
  return { enabled: s.enabled, days_before: s.daysBefore, on_due: s.onDue, days_after: s.daysAfter, send_at: s.sendAt, templates: s.templates };
}

/** Erro de validação do formulário de regras, ou null. */
export function checkReminderSettings(s: ReminderSettings): string | null {
  if (!Number.isInteger(s.daysBefore) || s.daysBefore < 0 || s.daysBefore > 30) return 'Avise de 0 a 30 dias antes.';
  if (!Number.isInteger(s.daysAfter) || s.daysAfter < 0 || s.daysAfter > 60) return 'Avise de 0 a 60 dias depois.';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.sendAt)) return 'Escolha um horário, como 09:00.';
  for (const k of ['before', 'due', 'after'] as const) {
    const t = s.templates[k].trim();
    if (t.length < 10 || t.length > 600) return 'Cada mensagem precisa ter de 10 a 600 caracteres.';
  }
  return null;
}

/** Em que dia e hora cada lembrete sai para um vencimento ('aaaa-mm-dd'). */
export function reminderSchedule(dueOn: string, s: Pick<ReminderSettings, 'enabled' | 'daysBefore' | 'onDue' | 'daysAfter' | 'sendAt'>): { kind: ReminderKind; day: string; time: string }[] {
  if (!s.enabled) return [];
  const out: { kind: ReminderKind; day: string; time: string }[] = [];
  if (s.daysBefore > 0) out.push({ kind: 'before', day: addDays(dueOn, -s.daysBefore), time: s.sendAt });
  if (s.onDue) out.push({ kind: 'due', day: dueOn, time: s.sendAt });
  if (s.daysAfter > 0) out.push({ kind: 'after', day: addDays(dueOn, s.daysAfter), time: s.sendAt });
  return out;
}

/**
 * Preenche o modelo. Sem link (fiado sem cobrança), a frase que pede o link sai inteira, para a mensagem não ficar
 * com "pague por aqui:" vazio.
 */
export function fillTemplate(t: string, v: { cliente: string; valor: string; vencimento: string; link: string | null }): string {
  let texto = t;
  if (!v.link) texto = texto.replace(/[^.!?\n]*\{link\}[^.!?\n]*[.!?]?/g, '');
  return texto
    .replace(/\{cliente\}/g, v.cliente)
    .replace(/\{valor\}/g, v.valor)
    .replace(/\{vencimento\}/g, v.vencimento)
    .replace(/\{link\}/g, v.link ?? '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
