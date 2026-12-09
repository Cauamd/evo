import { describe, expect, it } from 'vitest';
import { businessProfileSchema, vocabulary } from '../profile';

const ok = { segment: 'commerce', segmentOther: '', salesChannels: ['counter'], teamSize: 'solo', pains: ['stock'], customerTerm: 'auto' } as const;

describe('perfil do negócio', () => {
  it('aceita o perfil completo', () => {
    expect(businessProfileSchema.safeParse(ok).success).toBe(true);
  });
  it('exige um jeito de vender e uma dor', () => {
    expect(businessProfileSchema.safeParse({ ...ok, salesChannels: [] }).success).toBe(false);
    expect(businessProfileSchema.safeParse({ ...ok, pains: [] }).success).toBe(false);
  });
  it('"outro" pede explicação', () => {
    expect(businessProfileSchema.safeParse({ ...ok, segment: 'other', segmentOther: '' }).success).toBe(false);
    expect(businessProfileSchema.safeParse({ ...ok, segment: 'other', segmentOther: 'Pet shop' }).success).toBe(true);
  });
  it('vocabulário', () => {
    expect(vocabulary('commerce')).toMatchObject({ customer: 'cliente', product: 'produto' });
    expect(vocabulary('beauty', 'paciente')).toMatchObject({ customers: 'pacientes', products: 'serviços' });
  });
});
