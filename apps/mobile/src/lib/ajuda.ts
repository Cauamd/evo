/** Central de ajuda: respostas rápidas para as dúvidas mais comuns, com os caminhos do app. */
export const ARTIGOS: readonly { id: string; titulo: string; chaves: string; texto: string }[] = [
  { id: 'importar', titulo: 'Como importar produtos por planilha', chaves: 'produtos excel csv importar', texto: 'Em Mais, abra Importar planilha. O Evo aceita CSV e Excel (.xlsx). Colunas: nome, categoria, custo, preço e estoque. Confira a prévia antes de confirmar.' },
  { id: 'acesso', titulo: 'Criar o acesso de um funcionário', chaves: 'equipe acesso senha usuario funcionario convite', texto: 'Em Equipe, aba Acessos, toque em Convidar. Informe o e-mail da pessoa e o perfil. Ela recebe um convite, cria a própria senha e entra pela tela de entrada.' },
  { id: 'lucro', titulo: 'Esconder lucro e custo do vendedor', chaves: 'permissao lucro custo vendedor caixa', texto: 'Os perfis Vendedor e Caixa já vêm sem ver lucro e custo. Para mudar, edite o acesso do funcionário em Equipe e ligue ou desligue essa permissão.' },
  { id: 'cobranca', titulo: 'Gerar uma cobrança Pix ou boleto', chaves: 'cobranca pix boleto cartao link asaas', texto: 'Em Cobranças, toque em Nova cobrança, ou abra o fiado em A receber e toque em Cobrar. Copie o Pix, a linha digitável ou o link e mande para o cliente.' },
  { id: 'extrato', titulo: 'Conciliar o extrato do banco', chaves: 'extrato ofx csv conciliacao banco', texto: 'Baixe o extrato em OFX no app do banco e importe em Conciliação. O Evo sugere o par de cada lançamento; é só aceitar ou criar um lançamento novo.' },
  { id: 'copia', titulo: 'Baixar uma cópia dos meus dados', chaves: 'backup copia seguranca planilha exportar', texto: 'Em Configurações, Seus dados e privacidade, baixe as planilhas de clientes, produtos, vendas e compras. O histórico de alterações mostra quem mudou o quê e deixa desfazer.' },
  { id: 'logo', titulo: 'Colocar meu logo nos recibos', chaves: 'marca logo recibo personalizacao cor', texto: 'Em Perfil e marca, aba Personalização, envie o logo e escolha as cores. Recibos e orçamentos passam a usar a sua marca.' },
  { id: 'site', titulo: 'Como ter meu site', chaves: 'site dominio landing pagina', texto: 'Em Meu site, escolha o tipo de página e o modelo, preencha as informações do negócio e toque em Montar com a Evo no WhatsApp. Nos planos Completo e Deluxe a página sai com desconto.' },
];

const semAcento = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Artigos que têm todas as palavras digitadas no título, nas palavras-chave ou no texto. */
export function buscarArtigos(busca: string) {
  const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
  return ARTIGOS.filter((a) => {
    const alvo = semAcento(`${a.titulo} ${a.chaves} ${a.texto}`);
    return palavras.every((p) => alvo.includes(p));
  });
}
