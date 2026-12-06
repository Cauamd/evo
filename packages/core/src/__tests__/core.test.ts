import { describe, expect, it } from 'vitest';
import { aplicarPct, cpfCnpjValido, formatBRL, mascararTelefone, parseBRL, telefoneE164 } from '..';

describe('dinheiro em centavos', () => {
  it('formata em reais', () => expect(formatBRL(123456)).toBe('R$ 1.234,56'));
  it('lê texto digitado', () => {
    expect(parseBRL('12,50')).toBe(1250);
    expect(parseBRL('R$ 1.234,56')).toBe(123456);
    expect(parseBRL('abc')).toBeNull();
  });
  it('aplica porcentagem com arredondamento', () => expect(aplicarPct(1999, 3.5)).toBe(70));
});

describe('telefone', () => {
  it('normaliza para E.164', () => expect(telefoneE164('(11) 99999-0001')).toBe('5511999990001'));
  it('rejeita número curto', () => expect(telefoneE164('123')).toBeNull());
  it('aplica máscara', () => expect(mascararTelefone('11999990001')).toBe('(11) 99999-0001'));
});

describe('CPF e CNPJ', () => {
  it('aceita documentos válidos', () => {
    expect(cpfCnpjValido('529.982.247-25')).toBe(true);
    expect(cpfCnpjValido('11.222.333/0001-81')).toBe(true);
  });
  it('rejeita inválidos e repetidos', () => {
    expect(cpfCnpjValido('111.111.111-11')).toBe(false);
    expect(cpfCnpjValido('123')).toBe(false);
  });
});
