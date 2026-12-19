import { describe, expect, it } from 'vitest';
import { matchesSearch, normalizeSearch } from '../busca';

describe('busca global', () => {
  it('ignora acento e maiúscula', () => {
    expect(normalizeSearch('  João Ç ')).toBe('joao c');
    expect(matchesSearch('joao', 'João Silva Teste')).toBe(true);
    expect(matchesSearch('SILVA', 'João Silva Teste')).toBe(true);
  });
  it('todas as palavras precisam aparecer, em qualquer texto', () => {
    expect(matchesSearch('maria fiado', 'Maria Fiado Teste')).toBe(true);
    expect(matchesSearch('maria joao', 'Maria Fiado Teste')).toBe(false);
    expect(matchesSearch('caneca', 'Caneca Teste', 'SKU-1')).toBe(true);
    expect(matchesSearch('sku-1', 'Caneca Teste', 'SKU-1')).toBe(true);
  });
  it('busca vazia acha tudo; texto vazio não quebra', () => {
    expect(matchesSearch('', 'qualquer')).toBe(true);
    expect(matchesSearch('x', null, undefined)).toBe(false);
  });
});
