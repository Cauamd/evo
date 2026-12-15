import { describe, expect, it } from 'vitest';
import { changePasswordSchema, profileSchema } from '../index';

describe('meu perfil', () => {
  it('nome, e-mail e telefone', () => {
    expect(profileSchema.safeParse({ name: 'Ana Souza', email: 'ANA@x.com ', phone: '' }).success).toBe(true);
    expect(profileSchema.safeParse({ name: 'An', email: 'ana@x.com', phone: '' }).success).toBe(false);
    expect(profileSchema.safeParse({ name: 'Ana Souza', email: 'ana@x.com', phone: '1499' }).success).toBe(false);
    const r = profileSchema.parse({ name: ' Ana Souza ', email: 'ANA@X.COM', phone: '(14) 99112-1573' });
    expect(r.name).toBe('Ana Souza');
    expect(r.email).toBe('ana@x.com');
  });
  it('troca de senha', () => {
    expect(changePasswordSchema.safeParse({ current: 'velha123', password: 'novasenha1', confirm: 'novasenha1' }).success).toBe(true);
    const iguais = changePasswordSchema.safeParse({ current: 'mesma1234', password: 'mesma1234', confirm: 'mesma1234' });
    expect(iguais.success).toBe(false);
    const diferente = changePasswordSchema.safeParse({ current: 'velha123', password: 'novasenha1', confirm: 'outra' });
    expect(diferente.error?.issues[0]?.path).toEqual(['confirm']);
  });
});
