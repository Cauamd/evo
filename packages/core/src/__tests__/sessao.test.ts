import { describe, expect, it } from 'vitest';

import { isSessionError } from '../sessao';

describe('sessão', () => {
  it('sessão revogada ou vencida é erro de sessão', () => {
    expect(isSessionError({ code: 'refresh_token_not_found', message: 'Invalid Refresh Token: Refresh Token Not Found' })).toBe(true);
    expect(isSessionError({ code: 'session_not_found' })).toBe(true);
    expect(isSessionError({ code: 'PGRST303', message: 'JWT expired' })).toBe(true);
    expect(isSessionError({ name: 'AuthSessionMissingError', message: 'Auth session missing!' })).toBe(true);
  });
  it('falta de internet e erro comum não derrubam a sessão', () => {
    expect(isSessionError({ name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 })).toBe(false);
    expect(isSessionError({ code: '42501', message: 'Você não tem permissão para fazer isso.' })).toBe(false);
    expect(isSessionError(new Error('Network request failed'))).toBe(false);
    expect(isSessionError(null)).toBe(false);
  });
});
