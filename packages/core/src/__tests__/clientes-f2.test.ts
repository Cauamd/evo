import { describe, expect, it } from 'vitest';
import { customerRow, duplicateText, emptyCustomer, normalizeTags } from '../customers';

describe('tags de cliente', () => {
  it('normaliza como o banco', () => {
    expect(normalizeTags(['  Atacado ', 'atacado', '', 'Recorrente'])).toEqual(['atacado', 'recorrente']);
  });
  it('sem tags no formulário, não toca a coluna', () => {
    const { tags: _t, ...semTags } = emptyCustomer;
    expect('tags' in customerRow({ ...semTags, name: 'Ana' })).toBe(false);
    expect(customerRow({ ...emptyCustomer, name: 'Ana', tags: ['VIP'] }).tags).toEqual(['vip']);
  });
});

describe('aviso de duplicidade', () => {
  it('frases', () => {
    const base = { customerId: '1', name: 'Maria', phone: null, document: null };
    expect(duplicateText({ ...base, reason: 'phone' })).toBe('Maria já usa esse telefone.');
    expect(duplicateText({ ...base, reason: 'document' })).toBe('Maria já usa esse CPF/CNPJ.');
    expect(duplicateText({ ...base, reason: 'phone_document' })).toBe('Maria já usa esse telefone e esse CPF/CNPJ.');
  });
});
