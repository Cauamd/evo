import { z } from 'zod';

import type { Cents } from './money';

/** Como o cliente pagou um fiado (não existe "fiado" de novo: aí seria outro fiado). */
export const RECEIVE_METHODS = [
  { value: 'pix', label: 'Pix' },
  { value: 'cash', label: 'Dinheiro' },
  { value: 'card', label: 'Cartão' },
] as const;
export type ReceiveMethod = (typeof RECEIVE_METHODS)[number]['value'];

export function receiveMethodLabel(method: string): string {
  return RECEIVE_METHODS.find((m) => m.value === method)?.label ?? method;
}

export type ReceivableState = 'overdue' | 'due_today' | 'upcoming';

/** Dias de atraso (positivo = atrasado, 0 = vence hoje, negativo = falta). Datas como "aaaa-mm-dd". */
export function daysOverdue(dueDate: string, today: string): number {
  const dia = 86_400_000;
  return Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${dueDate}T12:00:00Z`)) / dia);
}

export function receivableState(dueDate: string, today: string): ReceivableState {
  const d = daysOverdue(dueDate, today);
  return d > 0 ? 'overdue' : d === 0 ? 'due_today' : 'upcoming';
}

/** Frase curta para a lista: "Vence hoje", "Atrasado há 3 dias", "Vence em 5 dias". */
export function dueText(dueDate: string, today: string): string {
  const d = daysOverdue(dueDate, today);
  if (d === 0) return 'Vence hoje';
  if (d > 0) return `Atrasado há ${d} ${d === 1 ? 'dia' : 'dias'}`;
  return `Vence em ${-d} ${-d === 1 ? 'dia' : 'dias'}`;
}

export interface OpenReceivable {
  amountCents: Cents;
  receivedCents: Cents;
}

export const remainingCents = (r: OpenReceivable): Cents => Math.max(r.amountCents - r.receivedCents, 0);

/** Soma do que falta receber. */
export function totalRemaining(list: OpenReceivable[]): Cents {
  return list.reduce((s, r) => s + remainingCents(r), 0);
}

/** Confere o recebimento antes de enviar (o banco confere de novo). Devolve a mensagem ou null. */
export function checkReceive(amountCents: Cents, remaining: Cents): string | null {
  if (!Number.isInteger(amountCents) || amountCents <= 0) return 'Informe um valor maior que zero';
  if (amountCents > remaining) return 'O valor passa do que falta receber';
  return null;
}

export const receiveSchema = z.object({
  amountCents: z.number().int().positive('Informe um valor maior que zero'),
  method: z.enum(['cash', 'pix', 'card']),
});

/** Endereço público do comprovante. O código tem 64 caracteres (hexadecimal). */
export function receiptUrl(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, '')}/r/${token}`;
}

/** Mensagem com o link do comprovante, para colar no WhatsApp ou em qualquer conversa. */
export function receiptMessage(companyName: string, saleNumber: number, url: string): string {
  return `Comprovante da venda #${saleNumber} — ${companyName}: ${url}`;
}

/** WhatsApp sem número: a pessoa escolhe para quem enviar. */
export const whatsAppShareUrl = (text: string): string => `https://wa.me/?text=${encodeURIComponent(text)}`;

export const isReceiptToken = (v: string): boolean => /^[0-9a-f]{64}$/.test(v);

export interface ReceiptPayment {
  method: string;
  amount_cents: number;
  due_date: string | null;
  paid: boolean;
}

/** O que o banco devolve em public_receipt (só o que o comprovante pode mostrar). */
export interface PublicReceipt {
  company_name: string;
  company_phone: string | null;
  company_logo_url: string | null;
  /** Marca própria (Deluxe); null no padrão Evo. Ler com `parsePublicBrand`. */
  brand?: unknown;
  number: number;
  sold_at: string;
  status: 'confirmed' | 'canceled';
  customer_first_name: string | null;
  subtotal_cents: number;
  discount_cents: number;
  surcharge_cents: number;
  total_cents: number;
  items: {
    description: string;
    quantity: number;
    unit_price_cents: number;
    discount_cents: number;
    surcharge_cents: number;
    total_cents: number;
  }[];
  payments: ReceiptPayment[];
}
