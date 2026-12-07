export interface AuthLink {
  accessToken: string | null;
  refreshToken: string | null;
  /** "recovery" no link de "Esqueci a senha". */
  type: string | null;
  /** Texto de erro devolvido pelo Supabase (link vencido, por exemplo). */
  error: string | null;
}

/**
 * Lê os dados de autenticação que o Supabase põe no link do e-mail (no trecho depois de # ou ?).
 * Devolve null se a URL não trouxer nada de autenticação.
 */
export function parseAuthLink(url: string): AuthLink | null {
  const [semFragmento, fragmento = ''] = url.split('#');
  const consulta = semFragmento?.split('?')[1] ?? '';
  const params = new URLSearchParams(fragmento || consulta);
  if (fragmento && consulta) {
    // tokens vêm no fragmento; erros às vezes na consulta
    new URLSearchParams(consulta).forEach((v, k) => {
      if (!params.has(k)) params.set(k, v);
    });
  }
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  const error = params.get('error_description') ?? params.get('error');
  if (!accessToken && !refreshToken && !error) return null;
  return { accessToken, refreshToken, type: params.get('type'), error };
}
