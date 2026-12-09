import { receiptMessage, receiptUrl } from '@evo/core';

/** Endereço do sistema web (para o link público do comprovante). Vazio = o app não sabe qual é. */
const base = process.env.EXPO_PUBLIC_WEB_URL ?? '';

export const comprovanteUrl = (token: string): string | null => (base ? receiptUrl(base, token) : null);

/** Texto pronto para compartilhar o comprovante (ou null se o endereço do web não foi configurado). */
export function mensagemComprovante(empresa: string, numero: number, token: string): string | null {
  const url = comprovanteUrl(token);
  return url ? receiptMessage(empresa, numero, url) : null;
}

export const webBase = (): string | null => (base ? base : null);
