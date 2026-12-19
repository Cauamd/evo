/** Mensagem de erro para a tela. Os erros de `@evo/data` já chegam em português. */
export function textoErro(e: unknown, padrao = 'Não deu certo agora. Tente de novo em instantes.'): string {
  if (!(e instanceof Error) || !e.message) return padrao;
  return e.name === 'TypeError' ? padrao : e.message;
}
