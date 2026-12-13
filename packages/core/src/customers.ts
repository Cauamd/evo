import { z } from 'zod';

import { cpfCnpjValido } from './documento';

/** Clientes: validação, endereço, WhatsApp e funil. */

const digitos = (v: string) => v.replace(/\D/g, '');

// type (não interface) para caber no tipo Json da coluna address.
export type Address = {
  cep?: string;
  street?: string;
  number?: string;
  complement?: string;
  district?: string;
  city?: string;
  state?: string;
};

export const FUNNEL_STAGES = [
  { value: 'talking', label: 'Conversando' },
  { value: 'in_progress', label: 'Em andamento' },
  { value: 'done', label: 'Finalizado' },
] as const;
export type FunnelStage = (typeof FUNNEL_STAGES)[number]['value'];

export const customerSchema = z.object({
  name: z.string().trim().min(2, 'Digite o nome do cliente').max(120, 'Use até 120 letras'),
  phone: z.string().refine((v) => {
    const d = digitos(v);
    return d === '' || (d.length >= 10 && d.length <= 11);
  }, 'Telefone com DDD, ex.: (14) 99112-1573'),
  email: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || z.string().email().safeParse(v).success,
      'Esse e-mail parece incompleto',
    ),
  document: z
    .string()
    .refine(
      (v) => digitos(v) === '' || cpfCnpjValido(v),
      'CPF ou CNPJ inválido. Confira os números',
    ),
  cep: z
    .string()
    .refine((v) => digitos(v) === '' || digitos(v).length === 8, 'O CEP tem 8 números'),
  street: z.string().trim().max(120),
  number: z.string().trim().max(20),
  district: z.string().trim().max(80),
  city: z.string().trim().max(80),
  state: z.string().trim().max(2),
  birthday: z.string().refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Use a data como 21/05/1990'),
  notes: z.string().trim().max(2000, 'Use até 2000 letras'),
  stage: z.enum(['talking', 'in_progress', 'done']),
  tags: z
    .array(z.string().trim().min(1).max(30, 'Cada tag pode ter até 30 letras'))
    .max(10, 'Use até 10 tags')
    .optional(),
});
export type CustomerValues = z.input<typeof customerSchema>;

export const emptyCustomer: CustomerValues = {
  name: '',
  phone: '',
  email: '',
  document: '',
  cep: '',
  street: '',
  number: '',
  district: '',
  city: '',
  state: '',
  birthday: '',
  notes: '',
  stage: 'talking',
  tags: [],
};

/** Cadastro rápido dentro da venda: só nome e telefone. */
export const quickCustomerSchema = customerSchema.pick({ name: true, phone: true });

/** Linha pronta para a tabela customers (só números em telefone, documento e CEP). */
export function customerRow(v: CustomerValues) {
  const address: Address = {};
  const cep = digitos(v.cep);
  if (cep) address.cep = cep;
  for (const k of ['street', 'number', 'district', 'city', 'state'] as const) {
    const t = v[k].trim();
    if (t) address[k] = k === 'state' ? t.toUpperCase() : t;
  }
  return {
    name: v.name.trim(),
    phone: digitos(v.phone) || null,
    email: v.email.trim().toLowerCase() || null,
    document: digitos(v.document) || null,
    address,
    birthday: v.birthday || null,
    notes: v.notes.trim() || null,
    stage: v.stage,
    // Sem tags no formulário (ex.: cadastro rápido), a coluna não é tocada.
    ...(v.tags ? { tags: normalizeTags(v.tags) } : {}),
  };
}

/** Tags em minúsculas, sem espaço nas pontas, sem vazias e sem repetir (a mesma regra do banco). */
export function normalizeTags(tags: readonly string[]): string[] {
  const out: string[] = [];
  for (const t of tags) {
    const n = t.trim().toLowerCase();
    if (n && !out.includes(n)) out.push(n);
  }
  return out;
}

/** Tags que costumam servir; aparecem como atalho ao digitar. */
export const TAG_SUGGESTIONS = ['atacado', 'varejo', 'recorrente', 'vip', 'indicação'] as const;

export interface DuplicateCustomer {
  customerId: string;
  name: string;
  phone: string | null;
  document: string | null;
  reason: 'phone' | 'document' | 'phone_document';
}

/** Frase do aviso de cadastro repetido. */
export function duplicateText(d: DuplicateCustomer): string {
  const quem = d.name;
  if (d.reason === 'phone_document') return `${quem} já usa esse telefone e esse CPF/CNPJ.`;
  if (d.reason === 'phone') return `${quem} já usa esse telefone.`;
  return `${quem} já usa esse CPF/CNPJ.`;
}

/** Link do WhatsApp (wa.me) para um telefone brasileiro. null se o telefone não serve. */
export function whatsappLink(phone: string | null | undefined, text?: string): string | null {
  let d = digitos(phone ?? '');
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return null;
  const base = `https://wa.me/55${d}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

/** "11222333000181" -> "11.222.333/0001-81"; "52998224725" -> "529.982.247-25". */
export function formatDocument(doc: string | null | undefined): string {
  const d = digitos(doc ?? '');
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  return doc ?? '';
}

/** Máscara de CPF/CNPJ enquanto digita. */
export function maskDocument(texto: string): string {
  const d = digitos(texto).slice(0, 14);
  if (d.length <= 11) {
    return d
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4');
  }
  return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{0,2})/, '$1.$2.$3/$4-$5');
}

export function maskCep(texto: string): string {
  const d = digitos(texto).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

/** "Rua X, 10 · Centro · Marília/SP" */
export function formatAddress(a: Address | null | undefined): string {
  if (!a) return '';
  const rua = [a.street, a.number].filter(Boolean).join(', ');
  const cidade = [a.city, a.state].filter(Boolean).join('/');
  return [rua, a.district, cidade].filter(Boolean).join(' · ');
}

/** Busca de cliente por nome (sem acento nem caixa), telefone ou documento (só dígitos). Termo vazio casa com todos. */
export function customerMatches(c: { name: string; phone?: string | null; document?: string | null }, termo: string): boolean {
  const t = termo.trim();
  if (!t) return true;
  const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (sem(c.name).includes(sem(t))) return true;
  const dig = t.replace(/\D/g, '');
  return dig.length >= 3 && ((c.phone ?? '').replace(/\D/g, '').includes(dig) || (c.document ?? '').replace(/\D/g, '').includes(dig));
}
