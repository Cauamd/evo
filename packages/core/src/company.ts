import { z } from 'zod';

import { cpfCnpjValido } from './documento';
import { BUSINESS_TYPES } from './profile';

/**
 * Tipo de negócio: uma lista só (P7/D15), a mesma do Perfil do negócio. Vale no Começar, em criar empresa,
 * nas Configurações e no Perfil; tudo grava em `companies.segment`.
 */
export const SEGMENTS = BUSINESS_TYPES;

export type SegmentValue = (typeof SEGMENTS)[number]['value'];

const segmentValues = SEGMENTS.map((s) => s.value) as [SegmentValue, ...SegmentValue[]];

export const newCompanySchema = z.object({
  name: z.string().trim().min(2, 'Digite o nome da empresa').max(120, 'Use até 120 letras'),
  document: z
    .string()
    .refine(
      (v) => v.replace(/\D/g, '') === '' || cpfCnpjValido(v),
      'CPF ou CNPJ inválido. Confira os números',
    ),
  segment: z.union([z.enum(segmentValues), z.literal('')]),
});
export type NewCompanyValues = z.input<typeof newCompanySchema>;

export const inviteStaffSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Digite o e-mail da pessoa')
    .email('Esse e-mail parece incompleto. Confira o @ e o domínio')
    .transform((v) => v.toLowerCase()),
});
export type InviteStaffValues = z.input<typeof inviteStaffSchema>;

export const ROLE_LABEL = { owner: 'Dono', staff: 'Funcionário' } as const;

/** Dados cadastrais da empresa (configurações e início guiado). */
export const companyProfileSchema = newCompanySchema.extend({
  phone: z.string().refine((v) => {
    const d = v.replace(/\D/g, '');
    return d === '' || (d.length >= 10 && d.length <= 11);
  }, 'Telefone com DDD, ex.: (14) 99112-1573'),
  email: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || z.string().email().safeParse(v).success,
      'Esse e-mail parece incompleto',
    ),
});
export type CompanyProfileValues = z.input<typeof companyProfileSchema>;
