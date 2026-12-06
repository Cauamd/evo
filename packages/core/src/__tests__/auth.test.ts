import { describe, expect, it } from 'vitest';
import { loginSchema, mensagemErroAuth, newPasswordSchema, passwordStrength, resetRequestSchema, signupSchema } from '..';

describe('schemas de autenticação', () => {
  it('login normaliza o e-mail', () => {
    const r = loginSchema.parse({ email: '  Ana@Teste.DEV ', password: 'segredo1', remember: true });
    expect(r.email).toBe('ana@teste.dev');
  });
  it('login recusa e-mail incompleto e senha curta', () => {
    const r = loginSchema.safeParse({ email: 'ana@', password: '123', remember: false });
    expect(r.success).toBe(false);
  });
  it('cadastro exige aceite dos termos e telefone com DDD', () => {
    const base = { name: 'Ana Souza', business: 'Loja', email: 'ana@teste.dev', phone: '(14) 99112-1573', password: 'senha1234' };
    expect(signupSchema.safeParse({ ...base, terms: false }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, phone: '9911', terms: true }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, terms: true }).success).toBe(true);
  });
  it('recuperação pede e-mail válido', () => {
    expect(resetRequestSchema.safeParse({ email: 'x' }).success).toBe(false);
    expect(resetRequestSchema.safeParse({ email: 'x@y.com' }).success).toBe(true);
  });
  it('senha nova precisa ser repetida igual', () => {
    expect(newPasswordSchema.safeParse({ password: 'senha1234', confirm: 'outra1234' }).success).toBe(false);
    expect(newPasswordSchema.safeParse({ password: 'senha1234', confirm: 'senha1234' }).success).toBe(true);
  });
});

describe('força da senha e mensagens', () => {
  it('mede a força', () => {
    expect(passwordStrength('abc').level).toBe(0);
    expect(passwordStrength('Senha#Forte2026').level).toBe(4);
  });
  it('traduz erros conhecidos', () => {
    expect(mensagemErroAuth({ code: 'invalid_credentials' })).toContain('E-mail ou senha incorretos');
    expect(mensagemErroAuth({ status: 429 })).toContain('Muitas tentativas');
    expect(mensagemErroAuth(null)).toContain('Tente de novo');
  });
});

import { parseAuthLink } from '..';

describe('link de autenticação do e-mail', () => {
  it('lê os tokens do fragmento', () => {
    const r = parseAuthLink('evo://nova-senha#access_token=AAA&refresh_token=BBB&type=recovery');
    expect(r).toEqual({ accessToken: 'AAA', refreshToken: 'BBB', type: 'recovery', error: null });
  });
  it('lê o erro de link vencido', () => {
    const r = parseAuthLink('evo://nova-senha?error=access_denied#error_description=Email+link+is+invalid+or+has+expired');
    expect(r?.error).toBe('Email link is invalid or has expired');
    expect(r?.accessToken).toBeNull();
  });
  it('ignora links sem autenticação', () => {
    expect(parseAuthLink('evo://vendas')).toBeNull();
  });
});
