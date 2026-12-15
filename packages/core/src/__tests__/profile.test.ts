import { describe, expect, it } from 'vitest';
import { businessProfileSchema, profileShortcuts, vocabLabel, vocabulary } from '../profile';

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

describe('vocabulário nos menus e atalhos do perfil', () => {
  it('troca Clientes e Produtos pelo termo do negócio e deixa o resto', () => {
    const v = vocabulary('beauty', 'paciente');
    expect(vocabLabel('Clientes', v)).toBe('Pacientes');
    expect(vocabLabel('Cliente', v)).toBe('Paciente');
    expect(vocabLabel('Produtos', v)).toBe('Serviços');
    expect(vocabLabel('Vendas', v)).toBe('Vendas');
    expect(vocabLabel('Clientes', vocabulary('commerce'))).toBe('Clientes');
  });

  it('um atalho por dor, só com o módulo ligado, no máximo três', () => {
    const v = vocabulary('commerce');
    const todos = ['customers', 'sales', 'stock', 'reports', 'purchases', 'payroll'];
    expect(profileShortcuts(['stock', 'profit', 'collect', 'contacts', 'team'], todos, v).map((s) => s.id)).toEqual(['stock', 'profit', 'collect']);
    expect(profileShortcuts(['stock', 'team'], ['sales', 'customers'], v)).toEqual([]);
    expect(profileShortcuts(['contacts', 'contacts'], ['customers'], vocabulary('services', 'aluno')).map((s) => s.title)).toEqual(['Organizar os alunos']);
    expect(profileShortcuts([], todos, v)).toEqual([]);
  });
});

describe('tipo de negócio: uma lista só (P7)', () => {
  it('criar empresa aceita os mesmos tipos do Perfil do negócio', async () => {
    const { SEGMENTS, newCompanySchema } = await import('../company');
    const { BUSINESS_TYPES } = await import('../profile');
    expect(SEGMENTS).toBe(BUSINESS_TYPES);
    for (const t of BUSINESS_TYPES) expect(newCompanySchema.safeParse({ name: 'Loja', document: '', segment: t.value }).success).toBe(true);
  });
});
