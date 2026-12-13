/** Regras puras da sessão de login (sem Supabase). */

const CODIGOS_SESSAO = new Set([
  'PGRST301',
  'PGRST302',
  'PGRST303',
  'bad_jwt',
  'session_not_found',
  'session_expired',
  'refresh_token_not_found',
  'refresh_token_already_used',
  'user_not_found',
]);

/**
 * A sessão deste aparelho acabou de vez (revogada, renovação recusada, usuário apagado).
 * Falta de internet NÃO conta: o app segue funcionando offline e tenta de novo depois.
 */
export function isSessionError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false;
  const x = e as { code?: unknown; name?: unknown; message?: unknown };
  if (typeof x.code === 'string' && CODIGOS_SESSAO.has(x.code)) return true;
  if (x.name === 'AuthSessionMissingError') return true;
  return typeof x.message === 'string' && /JWT expired|Refresh Token Not Found|Invalid Refresh Token/i.test(x.message);
}
