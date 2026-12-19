/** Erro com mensagem já em português, pronta para a tela. */
export class DataError extends Error {
  constructor(
    message: string,
    readonly code?: string,
    readonly hint?: string,
  ) {
    super(message);
  }
}

interface PgErro {
  message?: string;
  code?: string;
  details?: string;
  hint?: string | null;
}

const LIMIT_KINDS = ['products', 'customers', 'sales', 'users'];

const INGLES =
  /row-level security|permission denied|violates|duplicate key|null value|invalid input|syntax|relation|column|function/i;

/** Traduz o erro do Supabase. As funções do Evo já levantam mensagens em português. */
export function dataMessage(
  erro: PgErro,
  contexto?: { duplicate?: string; inUse?: string },
): string {
  const msg = erro.message ?? '';
  switch (erro.code) {
    case '53400':
      // Módulo fora do plano: o banco já manda a mensagem em português.
      if (erro.hint && !LIMIT_KINDS.includes(erro.hint)) return msg || 'Este recurso não faz parte do seu plano. Faça upgrade para continuar.';
      return 'Você chegou ao limite do seu plano. Escolha um plano maior para continuar.';
    case '54000':
      // Limite de empresas ou de convites: a mensagem já vem em português do banco.
      return INGLES.test(msg) || !msg ? 'Você chegou a um limite. Tente de novo mais tarde.' : msg;
    case '42501':
      return INGLES.test(msg) || !msg ? 'Você não tem permissão para fazer isso.' : msg;
    case '23505':
      return contexto?.duplicate ?? 'Já existe um cadastro igual.';
    case '23503':
      if (/violates foreign key/i.test(msg))
        return contexto?.inUse ?? 'Este cadastro tem histórico. Inative em vez de excluir.';
      return INGLES.test(msg) ? 'Cadastro relacionado não encontrado.' : msg;
    case '23514':
    case '22023':
    case 'P0001':
      return INGLES.test(msg) || !msg ? 'Confira os dados e tente de novo.' : msg;
    case '22003':
      return 'Um dos números é grande demais. Confira os valores e as quantidades.';
    case 'PGRST116':
      return 'Não encontrado.';
    default:
      if (/fetch|network|Failed to fetch|Network request failed/i.test(msg))
        return 'Sem conexão. Confira a internet e tente de novo.';
      return 'Não deu certo agora. Tente de novo em instantes.';
  }
}

export function fail(erro: PgErro, contexto?: { duplicate?: string; inUse?: string }): never {
  throw new DataError(dataMessage(erro, contexto), erro.code, erro.hint ?? undefined);
}

/** Erro de rede (para a fila offline do app decidir se tenta de novo). */
export function isNetworkError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /fetch|network|timeout|Sem conexão/i.test(msg);
}

/** Se o erro for de limite do plano, devolve qual (products, customers, sales, users). */
export function limitKindOf(e: unknown): 'products' | 'customers' | 'sales' | 'users' | null {
  if (!(e instanceof DataError) || e.code !== '53400') return null;
  return e.hint === 'products' || e.hint === 'customers' || e.hint === 'sales' || e.hint === 'users' ? e.hint : null;
}

/**
 * Se o erro for de módulo fora do plano (53400 com a chave do módulo em vez de um tipo de limite),
 * devolve a chave do módulo (stock, purchases, funnel...).
 */
export function moduleLockedOf(e: unknown): string | null {
  if (!(e instanceof DataError) || e.code !== '53400' || !e.hint) return null;
  return LIMIT_KINDS.includes(e.hint) ? null : e.hint;
}
