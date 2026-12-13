# Relatório do teste do app no celular (13/12/2026)

## Resumo
- **Aparelho:** Samsung SM-S721B, Android 17, fonte do sistema em 115%.
- **Build:** Evo (`com.evo.app` 0.1.0), distribuição de 12/12 às 21:50, apontando para o Supabase de **produção** e para `evo-mu-hazel.vercel.app`.
- **Conta:** a do dono, empresa **Evo**, por decisão do dono do produto.
- **Conexão:** adb por Wi-Fi, porque o cabo USB caía.

Rodei o roteiro V1–V18 em dois turnos (madrugada e manhã de 13/12). **Nada bloqueia o uso:** vender, cancelar, receber fiado, comprar, abrir e fechar o caixa, importar e contar o estoque funcionam, e os números conferem com o banco. Achei:
- 10 bugs que atrapalham (B1–B10);
- 22 detalhes (D1–D22);
- 4 faltas em relação à web (F1–F4);
- 6 dúvidas de produto (P1–P6).

Os mais sérios:
- **B1:** quantidade fracionada em produto por unidade;
- **B8:** contagem de estoque aplica sem confirmação;
- **B9:** "Sair" num aparelho derruba a sessão de todos os outros;
- **B10:** sessão perdida deixa a tela carregando para sempre.

**Verificações estáticas:**
- `typecheck`: OK.
- `test`: OK (131 testes).
- Lint do app: OK, rodando `eslint src` direto.
- `pnpm lint` e `expo` pelos atalhos de `node_modules/.bin` falham nesta máquina (Windows, Node 26, `nodeLinker: hoisted`). É problema de ambiente, não do código.
- O logcat do build de distribuição não registrou erros.

Prints em [`docs/relatorio-teste-app/`](relatorio-teste-app/).

## Bugs que atrapalham

| # | Onde | O que acontece | Como reproduzir | Causa provável |
|---|---|---|---|---|
| B1 | Estoque › Ajustar, Contagem, Compra | Produto em "un." aceita 1,5. O saldo real 8,5 aparece como "9 un." em toda parte (lista, estoque, compra "tem 6 un." com 5,5, contagem "No sistema: 11 un." com 10,5) | Ajustar estoque de um produto em un., tirar "1,5" | `apps/mobile/src/app/estoque/[id].tsx:44` não valida unidade inteira; o banco também não. `formatQuantity` (`packages/core/src/catalog.ts`) arredonda "un." para 0 casas. Print `b01` |
| B2 | Novo cliente | Com CPF inválido, a mensagem de erro fica no topo, fora da tela. "Cadastrar cliente" parece não fazer nada | Preencher o formulário até o fim com CPF errado e tocar em Cadastrar | Formulário não rola até o primeiro erro. Print `b02` |
| B3 | Caixa › Sangria | O campo diz "Motivo (opcional)", mas a sangria exige: "Explique o motivo." | Sangria sem motivo | Rótulo ou regra divergentes. Print `b03` |
| B4 | Registrar compra | As dicas das chaves são fixas: "Já recebi a mercadoria" sempre diz "*Ligado*, o estoque sobe agora". Com a chave desligada, a compra ficou "A caminho" e o estoque não subiu, ao contrário do que o texto prometia | Registrar compra sem mexer nas chaves | Texto da `dica` não depende do valor (`apps/mobile/src/app/compras/nova.tsx:289-290`). Print `b04` |
| B5 | Registro de alterações | Aparece "Ligou o módulo payroll", "Ligou o módulo cash" e "Tirou 1.5 do estoque" (número sem formato pt-BR e sem unidade) | Ligar Caixa ou Equipe e folha, ajustar com fração | Faltam `cash` e `payroll` em `MODULE_NAMES` (`packages/core/src/audit.ts:30`); `stock.adjust` usa `Math.abs(q)` cru. Print `b05` |
| B6 | Orçamento | A quantidade do item fica invisível entre "−" e "+" (o campo encolhe para 26 px) | Novo orçamento › Adicionar item | `Stepper` usa `flex-1 min-w-0` no campo (`apps/mobile/src/ui/evo/Stepper.tsx:48`) e, na linha do orçamento (`justify-between`), não tem largura. Print `b06` |
| B7 | Datas digitadas | Aniversário (cliente) e Vencimento (Contas a pagar) pedem AAAA-MM-DD, com o exemplo "1990-05-21". A regra é dd/mm/aaaa (a compra já usa dd/mm/aaaa) | Novo cliente; Contas a pagar › Nova conta | Campo de texto livre sem máscara. Print `d-data-aaaa-mm-dd` |
| B8 | Estoque › Contagem | "Aplicar contagem" ajusta o estoque **sem confirmação** e sem mostrar a diferença (ex.: −0,5) antes. A regra do projeto pede confirmação em ajuste de estoque | Contar um item com valor diferente e aplicar | `apps/mobile/src/app/estoque/contagem.tsx:42` chama `aplicar` direto. Print `b07` |
| B9 | Sair da conta (web e app) | Sair num lugar desconecta **todos** os aparelhos. Sair da web às 00:37 derrubou o app no celular; de manhã a renovação falhou com "Refresh Token Not Found" | Entrar no app e na web e sair na web | `signOut()` sem `scope` (o padrão do Supabase é `global`): `packages/data/src/auth.tsx:101`, `apps/web/lib/store/auth.ts:74` e `:140`. Usar `{ scope: 'local' }` |
| B10 | Qualquer tela, com a sessão expirada | Configurações ficou no esqueleto de carregamento por mais de 15 s, sem erro nem ida para o login. Só ao voltar apareceu o login | Sessão revogada (B9) e abrir o app | Falha de renovação não leva ao login nem mostra erro. Print `b08` |

## Detalhes
- **D1.** Saudação: o app diz "Bom dia" às 00:23; a web diz "Boa noite" antes das 5h (`apps/web/lib/format.ts`). Unificar em `packages/core`.
- **D2.** Primeiros passos: com o Painel desligado, "Fazer a primeira venda" nunca fica marcado (depende de `m?.yearTotalCents`, `(tabs)/index.tsx`).
- **D3.** A tela Módulos chama o painel de "Dashboard"; o Início fala "módulo Painel".
- **D4.** Começar, passo 3: o texto diz "Importe pelo Evo no computador", mas o app já tem Importar planilha.
- **D5.** Começar: a seta de voltar não tem rótulo de acessibilidade; o botão "Pular" encosta na borda direita.
- **D6.** Ponto duplo: "O saldo vai de 10 un. para 9 un.." e "Agora: 9 un..".
- **D7.** Comprovante público: o telefone da empresa sai sem máscara (`14991121573`).
- **D8.** Em Vendas, o aviso verde "Venda #1 registrada" continua depois de cancelar a venda.
- **D9.** Menu Mais: "Equipe e folha" e "Equipe e convites" ficam lado a lado, com nomes quase iguais.
- **D10.** Formulários:
  - o teclado não tem "Próximo";
  - voltar (seta ou botão do Android) descarta o formulário e a venda em andamento sem perguntar.
- **D11.** Leitor de tela:
  - lê "Tirar um Camiseta QA" (gênero fixo);
  - depois de carregar, o `Botao` passa a ser lido como "ocupado" (Começar, Caixa, Compra, Contagem, Importar). Passar `busy` só quando verdadeiro, em `apps/mobile/src/ui/evo/Botao.tsx`.
- **D12.** Funil: com a fonte em 115%, o chip "Finalizado" fica cortado na borda (print `d-funil-chip-cortado`).
- **D13.** Caixa:
  - a confirmação do fechamento mostra só a contagem (sem o esperado e sem a diferença);
  - o resultado aparece como "-R$ 5,00", e "Faltaram R$ 5,00" seria mais claro;
  - o mesmo campo "Valor" serve para sangria, suprimento e contagem;
  - a mensagem "Caixa fechado" aparece duplicada.
- **D14.** Nova venda com o teclado aberto: o rodapé ocupa quase a tela toda.
- **D15.** "Tipo de negócio" (Começar e criar empresa) e "O que você faz?" (Perfil do negócio) perguntam a mesma coisa com opções diferentes.
- **D16.** Campos de dinheiro já preenchidos (o valor unitário da compra vem com o custo) somam dígitos quando se digita por cima. Uma compra de R$ 1.000.090,00 passou sem nenhum alerta.
- **D17.** Fonte do sistema no máximo:
  - a aba "Clientes" quebra em "Cliente / s";
  - o texto dentro dos campos é cortado no alto (ex.: "Buscar produto", telefone);
  - os campos têm altura fixa.

  Prints `d-fonte-maxima-*`.
- **D18.** Lista de produtos com tudo inativo diz "Nenhum cadastro ainda. Cadastre o primeiro…".
- **D19.** Planilha baixada se chama `evo-sales.csv` (em inglês); a importação diz "1 prontas".
- **D20.** O seletor de arquivo da importação mostra fotos e tudo mais, em vez de só CSV.
- **D21.** Início: "Arrecadado em Dezembro R$ 137,70" é o valor vendido. O que entrou de fato foi R$ 111,80 (o Resumo separa "Vendido" e "Entrou").
- **D22.** Configurações › Assinatura repete "Teste grátis" duas vezes. O título do orçamento é "Orçamento 1", mas a lista usa "#1".

## Falta no app (a web tem)
- **F1.** Orçamento aprovado não tem "Virar venda". No app, tocar num orçamento aprovado abre o WhatsApp direto.
- **F2.** Não há "Mostrar inativos" em Produtos, Clientes e Fornecedores. **Um produto inativado no app não pode ser reativado no app.** Reativei o de teste abrindo o formulário pelo id.
- **F3.** "Equipe e folha" no app é só uma tela "em breve no app", mas o módulo aparece ligado.
- **F4.** O seletor de cliente na venda não tem busca, o que fica inviável com muitos clientes. O orçamento e o funil têm busca.

## Dúvidas de produto
- **P1. Lucro em % do produto.** Hoje é sobre o custo (R$ 26,85 sobre R$ 19,05 = 141%).
  - A) Manter sobre o custo (markup).
  - B) Sobre o preço (margem, 58%). **Recomendo B:** é o que o comerciante chama de "margem". Muda só o texto e o cálculo de exibição.
  - C) Mostrar os dois.
- **P2. Contas a pagar** mostrou R$ 0,00 com a compra #1 de R$ 90,00 "A pagar".
  - A) Somar as compras em aberto em Contas a pagar. **Recomendo A:** é um lugar só para ver o que se deve.
  - B) Deixar separado e explicar na tela.
- **P3. Fiado** não pergunta o vencimento na venda (fica 30 dias).
  - A) Manter 30 dias fixos.
  - B) Perguntar com 30 dias já preenchido. **Recomendo B:** é um toque a mais só no fiado.
- **P4. Região do Supabase.** Produção está em `ca-central-1`; o CLAUDE.md diz São Paulo (`sa-east-1`). Mudar de região exige migrar o projeto.
  - A) Migrar para São Paulo antes de ter clientes.
  - B) Manter e corrigir o CLAUDE.md.
- **P5. Plano.** O teste grátis aparece como "Plano Deluxe", mas a tela Planos só oferece Essencial e Pro. Qual nome mostrar no teste?
- **P6. Sair da conta (B9).**
  - A) Sair só deste aparelho. **Recomendo A.**
  - B) Manter "sair de todos" e avisar na tela.
  - C) Ter os dois botões.

## Funcionou (OK)
- **Começar:** passos 1 a 3, máscaras de telefone e CPF, validação de e-mail.
- **Módulos:** dependências travadas e "Em uso por".
- **Produto:** novo produto com lucro ao vivo; inativar e reativar (pelo formulário).
- **Vendas:**
  - venda em 3 toques (Pix);
  - comprovante e link público (mostra "cancelada");
  - cancelar com motivo obrigatório, e o estoque volta;
  - dinheiro com troco;
  - fiado exige cliente.
- **Estoque:**
  - ajuste com confirmação;
  - contagem (aplica certo);
  - câmera negada mostra uma mensagem clara.
- **Clientes:**
  - CEP preenche o endereço;
  - deslizar para a direita abre a venda;
  - deslizar para a esquerda oferece inativar quem já comprou;
  - ficha com pendências, mais comprados e histórico;
  - anotações.
- **A receber:** pagamento parcial; valor acima da dívida é recusado.
- **Caixa:** abrir, sangria e fechar com diferença.
- **Compras:**
  - fornecedor criado na hora;
  - receber depois, com custo médio correto (R$ 19,05);
  - marcar como paga e voltar para "a pagar".
- **Contas a pagar:** lançar e marcar como paga.
- **Orçamento:** item, desconto, cliente, validade, rascunho e edição.
- **Funil:** mover de etapa.
- **Telas que abrem e mostram os números certos:** Resumo, Relatório de compras, Fornecedores, Equipe, Avisos, Planos, Auditoria, Busca.
- **Importar CSV:** prévia com linha inválida e importação correta.
- **Configurações:**
  - editar a empresa;
  - baixar CSV (a folha de compartilhar abriu e foi fechada sem enviar).
- **Folhas:** fecham arrastando e com o voltar do Android.
- **Sem animações:** as telas e folhas funcionam.
- **Rotas `dev/*`:** voltam para o Início no build de produção.

## Não testado
- **Perfil funcionário:** o dono pediu para pular.
- **Cadastro de conta nova e "Excluir minha conta":** sem conta descartável.
- **Excluir empresa (agendar e desfazer):** a única empresa é a real do dono; só com a confirmação dele.
- **Sem internet (venda offline e reenvio sem duplicar):** o adb por Wi-Fi cai junto. Precisa do dono no modo avião ou do cabo USB estável.
- **Câmera lendo um código de barras de verdade:** neguei a permissão para não mexer nas permissões do aparelho.
- **Biometria e "Esqueci a senha":** pedem a senha ou o e-mail do dono.
- **Enviar orçamento e comprovante pelo WhatsApp:** abriria conversa com um número que pode ser de uma pessoa real.

## Dados de teste criados na empresa "Evo" (produção)
Todos têm "QA" no nome, para facilitar a limpeza:
- produtos "Camiseta QA" e "Importado QA" (categoria "Teste QA");
- cliente "Cliente QA", com uma anotação, na etapa "Em andamento" do funil;
- fornecedor "Fornecedor QA";
- vendas #1 (cancelada), #2 (dinheiro) e #3 (fiado, R$ 20,00 recebido);
- compra #1 (recebida e paga);
- conta "Conta QA" (R$ 100,00, paga);
- orçamento #1 (rascunho);
- um caixa aberto e fechado;
- ajustes de estoque.

Também ficou assim:
- todos os módulos ligados;
- onboarding concluído;
- tipo de negócio "Comércio".

O telefone `(14) 99112-1573`, que eu tinha gravado por engano na empresa, **já foi apagado**.

O celular voltou à configuração original: fonte em 1,15 e animações em 1,0.

## Correções propostas (um branch por item, na ordem)
1. **B1:** validar quantidade inteira para unidades contáveis (app, web e banco) e mostrar decimais quando existirem.
2. **B9 + B10:** `signOut({ scope: 'local' })` e levar ao login quando a renovação falhar (depende de P6).
3. **B8:** confirmação com a diferença antes de aplicar a contagem.
4. **B2:** rolar até o primeiro erro e destacar o campo.
5. **B6:** largura do `Stepper`.
6. **B4, B3 e D13:** textos e campos do Caixa e da Compra.
7. **B5, D6, D19 e D22:** textos (auditoria, ponto duplo, nome do CSV, plural).
8. **B7:** datas em dd/mm/aaaa com máscara.
9. **D11:** "ocupado" no leitor de tela e rótulos que faltam.
10. **D17 e D12:** fonte grande (altura mínima nos campos, abas e chips).
11. **F1 a F4:** paridade com a web. Cada um é uma tarefa; perguntar antes, porque cria tela ou ação nova.
12. **D1 a D4, D8, D14, D18, D21:** ajustes de texto e estado.
