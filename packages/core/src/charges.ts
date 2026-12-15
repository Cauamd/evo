/**
 * Cobranças pelo Asaas na conta do próprio cliente (F4 T7, ADR 0027). Regra pura: situação na leitura (vencida),
 * rótulos, líquido pela taxa informada e validação do formulário.
 */
import { z } from 'zod';

export type ChargeMethod = 'pix' | 'boleto' | 'card';
export type ChargeStoredStatus = 'pending' | 'paid' | 'canceled' | 'refunded';
export type ChargeStatus = ChargeStoredStatus | 'overdue';

export const CHARGE_METHODS: ChargeMethod[] = ['pix', 'boleto', 'card'];
export const CHARGE_METHOD_LABEL: Record<ChargeMethod, string> = { pix: 'Pix', boleto: 'Boleto', card: 'Cartão' };
export const CHARGE_STATUS_LABEL: Record<ChargeStatus, string> = {
  pending: 'Em aberto',
  overdue: 'Vencida',
  paid: 'Paga',
  canceled: 'Cancelada',
  refunded: 'Estornada',
};

/** Em aberto com vencimento antes de hoje = vencida. `today` em 'aaaa-mm-dd' (fuso de São Paulo). */
export function chargeStatus(c: { status: ChargeStoredStatus; dueOn: string }, today: string): ChargeStatus {
  return c.status === 'pending' && c.dueOn < today ? 'overdue' : c.status;
}

export interface GatewayFees {
  pix: number;
  boleto: number;
  card: number;
}
export const DEFAULT_GATEWAY_FEES: GatewayFees = { pix: 0.99, boleto: 1.99, card: 3.49 };

/** Quanto cai na conta depois da taxa (%) que o dono informou. */
export function netAfterFee(amountCents: number, feePercent: number): number {
  return amountCents - Math.round((amountCents * Math.max(0, feePercent)) / 100);
}

/** O Asaas só cobra a partir de R$ 5,00. */
export const MIN_CHARGE_CENTS = 500;

export const chargeFormSchema = z.object({
  customerId: z.string().uuid({ message: 'Escolha o cliente.' }),
  salePaymentId: z.string().uuid().nullable(),
  amountCents: z.number().int().min(MIN_CHARGE_CENTS, { message: 'O Asaas cobra a partir de R$ 5,00.' }),
  method: z.enum(['pix', 'boleto', 'card']),
  dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Escolha o vencimento.' }),
  description: z.string().trim().min(2, { message: 'Escreva o que está sendo cobrado.' }).max(200),
});
export type ChargeForm = z.infer<typeof chargeFormSchema>;

/** Chave da API do Asaas: confere o formato antes de mandar (a validação de verdade é no Asaas). */
export function looksLikeAsaasKey(key: string): boolean {
  const k = key.trim();
  return k.length >= 20 && k.length <= 300 && !/\s/.test(k);
}

/** Texto para mandar ao cliente (WhatsApp ou cópia). */
export function chargeShareText(c: { customerName: string; amountLabel: string; dueLabel: string; link: string | null; pixCode: string | null }): string {
  const nome = c.customerName.split(' ')[0] ?? c.customerName;
  const partes = [`Olá, ${nome}! Segue a cobrança de ${c.amountLabel}, com vencimento em ${c.dueLabel}.`];
  if (c.link) partes.push(`Pague por aqui: ${c.link}`);
  if (c.pixCode) partes.push(`Pix copia e cola: ${c.pixCode}`);
  return partes.join('\n');
}
