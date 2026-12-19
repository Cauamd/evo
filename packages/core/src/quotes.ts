/** Orçamentos: status, validade e mensagem de WhatsApp (wa.me). Regra pura, sem React nem Supabase. */
import { formatBRL } from './money';

export type QuoteStatus = 'draft' | 'sent' | 'approved' | 'paid' | 'declined' | 'canceled' | 'expired';

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  draft: 'Rascunho',
  sent: 'Enviado',
  approved: 'Aprovado',
  paid: 'Pago',
  declined: 'Recusado',
  canceled: 'Cancelado',
  expired: 'Vencido',
};

export const QUOTE_DEFAULT_VALIDITY_DAYS = 7;

/** O link e o WhatsApp só fazem sentido enquanto o orçamento está valendo: cancelado pela loja não se envia mais. */
export function quoteCanBeShared(status: QuoteStatus): boolean {
  return status !== 'draft' && status !== 'canceled';
}

/** Espelha `quote_effective_status`: rascunho e enviado vencem; os demais ficam como estão. */
export function quoteEffectiveStatus(status: Exclude<QuoteStatus, 'expired'>, validUntil: string, today: string): QuoteStatus {
  return (status === 'draft' || status === 'sent') && validUntil < today ? 'expired' : status;
}

/**
 * O que um orçamento é na ficha do cliente (HIS-05): "open" (rascunho ou enviado, ainda dentro da validade) ou
 * "approved" (o cliente aprovou e ainda não pagou). Pago, recusado e vencido não são pendência (null).
 */
export type PendingQuoteKind = 'open' | 'approved';

export function pendingQuoteKind(status: Exclude<QuoteStatus, 'expired'>, validUntil: string, today: string): PendingQuoteKind | null {
  const efetivo = quoteEffectiveStatus(status, validUntil, today);
  if (efetivo === 'draft' || efetivo === 'sent') return 'open';
  if (efetivo === 'approved') return 'approved';
  return null;
}

export interface QuoteLine {
  quantity: number;
  unitPriceCents: number;
  discountCents?: number;
}

export function quoteLineTotal(l: QuoteLine): number {
  return Math.round(l.quantity * l.unitPriceCents) - (l.discountCents ?? 0);
}

export function quoteTotals(lines: QuoteLine[], discountCents = 0): { subtotalCents: number; totalCents: number } {
  const subtotalCents = lines.reduce((s, l) => s + quoteLineTotal(l), 0);
  return { subtotalCents, totalCents: Math.max(0, subtotalCents - discountCents) };
}

/** Data de validade (yyyy-mm-dd) a partir de hoje (yyyy-mm-dd). */
export function quoteValidUntil(today: string, days = QUOTE_DEFAULT_VALIDITY_DAYS): string {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function quotePublicUrl(baseUrl: string, code: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/o/${code}`;
}

export function receiptPublicUrl(baseUrl: string, code: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/r/${code}`;
}

const onlyDigits = (s: string) => s.replace(/\D/g, '');

/** Link wa.me. Telefone brasileiro (10 ou 11 dígitos) ganha o 55; sem telefone, o dono escolhe o contato. */
export function whatsappShareLink(message: string, phone?: string | null): string {
  let digits = phone ? onlyDigits(phone) : '';
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
  const base = digits.length >= 12 ? `https://wa.me/${digits}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function quoteWhatsAppMessage(v: { companyName: string; customerFirstName?: string | null; number: number; totalCents: number; url: string; validUntil: string }): string {
  const oi = v.customerFirstName ? `Olá, ${v.customerFirstName}!` : 'Olá!';
  const [y, m, d] = v.validUntil.split('-');
  return `${oi} Segue o orçamento nº ${v.number} da ${v.companyName}, no valor de ${formatBRL(v.totalCents)}, válido até ${d}/${m}/${y}. Veja e aprove por aqui: ${v.url}`;
}

export function receiptWhatsAppMessage(v: { companyName: string; customerFirstName?: string | null; number: number; totalCents: number; url: string }): string {
  const oi = v.customerFirstName ? `Olá, ${v.customerFirstName}!` : 'Olá!';
  return `${oi} Obrigado pela compra na ${v.companyName}. Comprovante da venda nº ${v.number} (${formatBRL(v.totalCents)}): ${v.url}`;
}

/** Código público do orçamento: 64 caracteres hexadecimais (dois UUIDs sem hífen). */
export const isQuoteCode = (s: string): boolean => /^[0-9a-f]{64}$/.test(s);

export interface PublicQuote {
  company_name: string;
  company_phone: string | null;
  company_logo_url: string | null;
  /** Marca própria (Deluxe); null no padrão Evo. Ler com `parsePublicBrand`. */
  brand?: unknown;
  number: number;
  status: QuoteStatus;
  valid_until: string;
  customer_first_name: string | null;
  notes: string | null;
  subtotal_cents: number;
  discount_cents: number;
  total_cents: number;
  items: { description: string; quantity: number; unit_price_cents: number; discount_cents: number; total_cents: number }[];
}
