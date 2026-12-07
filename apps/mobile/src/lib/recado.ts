/** Recado de uma tela para a anterior ao voltar (ex.: cliente criado dentro da venda). */
let clienteCriado: { id: string; name: string } | null = null;

export const recado = {
  deixarCliente(c: { id: string; name: string }) {
    clienteCriado = c;
  },
  pegarCliente() {
    const c = clienteCriado;
    clienteCriado = null;
    return c;
  },
};
