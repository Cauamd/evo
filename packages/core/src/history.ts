import { ADJUSTMENT_REASONS } from './catalog';
import { formatDate } from './dates';
import { formatBRL } from './money';

/** Histórico de alterações (Deluxe, recurso 'backup-diario'; ADR 0031). */
export type HistoryEntity = 'produto' | 'preco' | 'estoque' | 'cliente' | 'venda';

export const HISTORY_ENTITIES: { id: HistoryEntity; label: string }[] = [
  { id: 'produto', label: 'Produto' },
  { id: 'preco', label: 'Preço' },
  { id: 'estoque', label: 'Estoque' },
  { id: 'cliente', label: 'Cliente' },
  { id: 'venda', label: 'Venda' },
];

export const historyEntityLabel = (e: string): string =>
  HISTORY_ENTITIES.find((x) => x.id === e)?.label ?? e;

export interface HistoryChange {
  field: string;
  label: string;
  before: unknown;
  after: unknown;
  beforeText?: string | null;
  afterText?: string | null;
}

export interface HistoryEntry {
  id: number;
  createdAt: string;
  entity: HistoryEntity;
  table: 'products' | 'customers' | 'sales' | 'stock_movements';
  recordId: string;
  title: string;
  changes: HistoryChange[];
  userName: string;
  revertedFields: string[];
  revertedAt: string | null;
}

export const HISTORY_RETENTION_OPTIONS = [30, 90, 180, 365] as const;
export type HistoryRetention = (typeof HISTORY_RETENTION_OPTIONS)[number];
export const DEFAULT_HISTORY_RETENTION: HistoryRetention = 90;

export function historyRetention(settings: unknown): HistoryRetention {
  const v = (settings as { history_retention_days?: unknown } | null)?.history_retention_days;
  return (HISTORY_RETENTION_OPTIONS as readonly number[]).includes(Number(v))
    ? (Number(v) as HistoryRetention)
    : DEFAULT_HISTORY_RETENTION;
}

const SALE_STATUS: Record<string, string> = { confirmed: 'Confirmada', canceled: 'Cancelada' };

/** Valor de um campo do histórico em texto para a tela. */
export function historyValueText(field: string, value: unknown, text?: string | null): string {
  // O banco guarda o código do motivo do ajuste ("loss · caixa amassada"); a tela mostra "Perda".
  if (text) return text.replace(/^(\w+)(?= ·|$)/, (c) => ADJUSTMENT_REASONS.find((r) => r.value === c)?.label ?? c);
  if (value === null || value === undefined || value === '') return '—';
  if (field.endsWith('_cents')) return formatBRL(Number(value));
  if (field === 'active') return value ? 'Sim' : 'Não';
  if (field === 'status') return SALE_STATUS[String(value)] ?? String(value);
  if (field === 'birthday') return formatDate(String(value));
  if (field === 'quantity' || field === 'min_stock') {
    const n = Number(value);
    return `${n > 0 && field === 'quantity' ? '+' : ''}${n.toLocaleString('pt-BR', { maximumFractionDigits: 3 })}`;
  }
  if (Array.isArray(value)) return value.length ? value.join(', ') : '—';
  if (typeof value === 'object') {
    const a = value as Record<string, unknown>;
    const linha = [a.street, a.number, a.district, a.city, a.state]
      .filter((x) => typeof x === 'string' && x.trim())
      .join(', ');
    return linha || '—';
  }
  return String(value);
}

/** Só produto e cliente voltam, e só o que ainda não voltou. */
export function canRevertChange(
  e: Pick<HistoryEntry, 'table' | 'revertedFields'>,
  field?: string,
): boolean {
  if (e.table !== 'products' && e.table !== 'customers') return false;
  return field ? !e.revertedFields.includes(field) : true;
}

export function parseHistoryChanges(raw: unknown): HistoryChange[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((c) => {
    if (!c || typeof c !== 'object') return [];
    const o = c as Record<string, unknown>;
    if (typeof o.field !== 'string') return [];
    return [
      {
        field: o.field,
        label: typeof o.label === 'string' ? o.label : o.field,
        before: o.before ?? null,
        after: o.after ?? null,
        beforeText: typeof o.before_text === 'string' ? o.before_text : null,
        afterText: typeof o.after_text === 'string' ? o.after_text : null,
      },
    ];
  });
}
