# Plano de correções do teste da web (relatório de 17 e 18/12/2026)

Status: **proposto em 19/12/2026; decisões D1–D6 tomadas pelo dono em 19/12/2026; aguardando o "pode começar".** Cada tarefa concluída marca o seu item aqui.

## Contexto
O teste da web feito pela extensão do Claude (35 rodadas, empresa "Loja Teste Evo", ambiente `evo-mu-hazel.vercel.app`) não achou falha P1. Achou:
- 7 falhas P2 no resumo, mais 2 nas rodadas seguintes (CLI-13 e DAS-05);
- cerca de 35 falhas P3 e observações.

Antes de escrever o plano, conferi no código e no banco de produção (só leitura) a causa de cada falha P2. O que achei muda o tamanho de algumas:

| Falha | Causa encontrada |
|---|---|
| CLI-13 Total gasto R$ 98,96 (era R$ 100) | Não é conta errada. O número animado (`CountUp`, `components/ui/primitives.tsx`) para no meio da animação quando a aba fica em segundo plano (o navegador pausa a animação) e nunca escreve o valor final. O banco devolve R$ 100,00. |
| DAS-05 "Vendido em 2026" R$ 0,00 em novembro | Mesma causa: o gráfico logo abaixo usa o mesmo número (`yearTotalCents`) e mostra R$ 231,00. O cartão trava no valor inicial da animação (zero). |
| DAS-03 "Estoque baixo 0 itens" e DAS-06 "A receber R$ 0,00" | Provavelmente a mesma causa (as duas contas no banco não dependem do mês). A tarefa T1 confirma. |
| VEN-23 números do resumo mudam por 1 segundo | Mesma animação. |
| DAS-02 "Primeiros passos" parado em 0/4 | Bug real: a web guarda os passos no navegador (`lib/store/ui.ts`, `markStep`) e nenhuma tela chama `markStep`. O app já calcula pelos dados reais (tem produto, cliente, venda). |
| CAI-19 sangria de R$ 500 com R$ 50 na gaveta | Bug real: a função `cash_move` (migration `20261209000400_caixa.sql`) não confere o dinheiro na gaveta. Vale para a web e o app. |
| PUB-02 / SEG-13 404 em inglês | Não existe `not-found.tsx` no app web; os links públicos chamam `notFound()` e caem na página padrão do Next.js. |
| VEN "Em estoque" mostra 10 com saldo 15 | Os saldos no banco estão certos (Ecobag começou com 15, Camiseta foi de 10 para 15). A tela de venda lê o mesmo saldo da tela de compra. Ainda não achei por que mostrou 10: a T5 começa reproduzindo. |
| NAV-01 busca global não acha clientes nem produtos | Não é bug: a paleta `Ctrl K` só foi feita para páginas e ações (o guia, NAV-04, diz isso). Achar registros é função nova: aprovada na decisão D2. |

## Decisões
| Tema | Situação | Decisão |
|---|---|---|
| D1 Sangria maior que o dinheiro da gaveta (CAI-19) | **decidido** | A: bloquear no banco, com a mensagem "Só tem R$ 50,00 na gaveta" |
| D2 Busca global de registros (NAV-01) | **decidido** | A: a paleta passa a achar clientes, produtos, fornecedores e venda pelo número, só nos módulos ligados e respeitando o perfil |
| D3 Orçamento cancelado pelo dono (ORC-09, PUB-09) | **decidido** | A: situação nova "Cancelado" (o cliente vê "Cancelado pela loja"), sem Link nem WhatsApp |
| D4 Entrada manual de estoque na auditoria (AUD-04) | **decidido** | A: registrar entrada manual; entrada por compra e baixa por venda continuam fora (já têm histórico próprio) |
| D5 Filtro por forma de pagamento nas vendas (VEN-22) | **decidido** | A: a venda dividida aparece no filtro, mas o total soma só a parte paga naquela forma |
| D6 Funil move sozinho para "Finalizado" (FUN-08) | **decidido** | A: continua manual (nenhum documento manda mover sozinho); nada muda |

## Andamento
| Tarefa | PR | Observação |
|---|---|---|
| T1 Números animados | #119 | mesclado; `CountUp` termina sempre no valor final |
| T2 Primeiros passos | em revisão | hook `useFirstSteps` conta no banco; web e app usam o mesmo |

## Tarefas
Ordem: o que mostra número errado ou deixa dinheiro errado primeiro; depois mensagens, formatos e acabamento. Uma tarefa por branch e PR. "Web e app" quer dizer que a correção vale para as duas pontas quando o defeito existe nas duas.

### Prioridade alta (P2)
| Tarefa | Itens do relatório | O que fazer | Onde |
|---|---|---|---|
| T1 Números animados que travam | CLI-13, DAS-05, DAS-03, DAS-06, VEN-23 | `CountUp` escreve o valor final quando a animação para ou é cancelada, e não anima com a aba escondida nem com "reduzir movimento"; leitor de tela recebe o valor final. Conferir o equivalente no app. Teste: Vitest do componente e Playwright do Dashboard trocando de mês. | web (`components/ui/primitives.tsx`), app se houver |
| T2 Primeiros passos pelos dados reais | DAS-02 | Hook novo em `packages/data` que conta produto, cliente, venda e fornecedor da empresa (`head: true`), usado pelo `Checklist` da web no lugar de `markStep`; o app passa a usar o mesmo hook. "Esconder" continua guardado no navegador. | web, app, `packages/data` |
| T3 Sangria limitada à gaveta (D1) | CAI-19 | Migration nova redefinindo `cash_move`: sangria acima de `cash_expected` é recusada com o valor que tem na gaveta. Formulário da web e do app mostra "Na gaveta: R$ X" e avisa antes de enviar. pgTAP da regra. | banco, web, app |
| T4 Página "não encontrada" em português | PUB-02, SEG-13, SEG-12, LEM-01, EST-14 | `app/not-found.tsx` (público, com a marca Evo) e `app/(app)/not-found.tsx` (dentro do sistema, com o mesmo texto do `/admin`). Em `/clientes/[id]` e nas outras telas com id na rota, id que não é UUID mostra "Não achei esse cliente" sem chamar o banco. | web |
| T5 Saldo "Em estoque" na venda | VEN-xx (10 contra 15) | Reproduzir com o navegador (produto novo com 15, entrada de estoque e abrir a venda), achar a causa e corrigir; Playwright que confere o saldo mostrado na venda. Se não reproduzir, registrar no relatório e cobrir com o teste. | web (e app se a causa for comum) |
| T6 Busca global de registros (D2) | NAV-01 | Paleta busca nos dados já carregados (clientes, produtos, fornecedores) e venda por número; abre a ficha. Mesmo design da paleta. | web |

### Contas e regras (P3)
| Tarefa | Itens | O que fazer | Onde |
|---|---|---|---|
| T7 Uma regra só para "está acabando" | EST-13, EST-11, DAS-03 | `restock_list` passa a usar "igual ou abaixo do mínimo", como a regra 11 do prompt e `stockStatus`; Dashboard, aba Saldo, "O que repor" e sino dão o mesmo número. Migration nova e pgTAP. | banco, web, app |
| T8 Orçamento cancelado (D3) | ORC-09, PUB-09 | Status `canceled` no banco (migration), em `packages/core/quotes.ts`, na lista, no link público e no app; sem Link e WhatsApp em cancelado e recusado. | banco, web, app |
| T9 Folha vencida | EQP-xx | Folha agendada com vencimento passado aparece como "Atrasado" (situação calculada, como em Contas a pagar), web e Meu painel. | web, app, `packages/core` |
| T10 Lucro potencial e total negativos | PRO-22, VEN-xx (desconto maior que o item) | Lucro potencial mostra o prejuízo (−R$ 70,00) em vermelho; campo de preço mostra "10,00". Na venda, desconto maior que o item é avisado na linha e o total nunca aparece negativo; o botão fica bloqueado com a mesma frase do servidor. | web, app |
| T11 Fluxo de caixa | FIN-03 | "Saldo inicial" vem com 0,00; o aviso diz o primeiro dia em que o caixa fica negativo. | web |
| T12 Auditoria de entradas (D4) | AUD-04 | Gatilho de auditoria também em `entry` manual. Migration nova. | banco |
| T13 Filtro por forma de pagamento (D5) | VEN-22 | O total do filtro soma só a parte paga naquela forma (venda dividida continua na lista); vale para "Fiado" e as outras formas. Vitest da conta em `packages/core`. | web, app |

### Mensagens e formulários (P3)
| Tarefa | Itens | O que fazer | Onde |
|---|---|---|---|
| T14 Erro que some ao corrigir e fica junto do campo | SUP-xx, PAG-05, COM-05, REC-08, FOR-13, FIN-07, CFG-33 | Nos diálogos de suporte, contas a pagar, compra, receber fiado, item do fornecedor e despesa: o erro fica embaixo do campo, o campo fica vermelho e a mensagem some quando o campo muda. Erros de dados da empresa reservam o espaço para o botão Salvar não pular. Conferir os mesmos formulários no app. | web, app |
| T15 Erro que diz qual campo | EQP-04, PRO-19, CLI-10, CLI-05 | Equipe: comissão até 100%, dia até 31 e salário obrigatório marcados no campo (Zod em `packages/core`). Produto: valor fora do limite do banco vira mensagem no campo, não "Não deu certo agora". Excluir cliente que comprou mostra o aviso "Este cliente já tem compras. Inative em vez de excluir." Telefone repetido: o aviso de duplicidade fica visível (conferir se aparece; se não, corrigir). | web, app, `packages/core`, `packages/data/errors.ts` |
| T16 Campos de número | EST-09, EST-10, CLI-04b | Quantidade com limite claro (ex.: "No máximo 9.999.999"), sem cortar dígito em silêncio; campo de quantidade vem vazio, não "0" (evita "0123"); reproduzir a perda de dígito no CEP e corrigir se existir. Mesmo cuidado no app. | web, app, `packages/core` |
| T17 Textos e formatos | UNI-xx, AUD-02, FOR-xx, DAS-06 | Mensagem de transferência mostra "tem 4" e não "4.000" (formatar no SQL, migration nova); auditoria mostra "Orçamento aprovado pelo cliente" e "recusado pelo cliente" no lugar de `quote_approved`/`quote_declined` (`packages/core/audit.ts`); telefone do fornecedor com máscara na lista; cartão do fiado diz "em aberto hoje" (não segue o mês). | banco, web, app, `packages/core` |
| T18 Gráficos com escala certa | GRA-xx, REL-09, REL-12 | Eixo calculado a partir do maior valor (R$ 0 a R$ 250 para R$ 231), com marcas redondas; vale para Dashboard, relatório de vendas e de compras. Conferir os gráficos do app. | web, app |

### Telas e listas (P3)
| Tarefa | Itens | O que fazer | Onde |
|---|---|---|---|
| T19 Módulos com cliques rápidos | CFG-02 | Ligar e desligar módulo um de cada vez: o interruptor fica ocupado até salvar e a lista recarrega do banco; nenhuma mudança se perde. | web, app |
| T20 Listas e filtros | FUN-07, CLI-20, CLI-19, NAV-xx | Funil não mostra os cartões do filtro anterior ao trocar; contadores das etapas seguem o filtro de tag; tabela de clientes sem rolagem lateral em tela estreita (ações num menu); conferir e corrigir "Marcar como lidos" no sino. | web |
| T21 Pontos a conferir | ONB-01, FOR-05, COM-13, ORC-14 | Reproduzir à mão: CPF/CNPJ que aparece preenchido no /comecar (pode ser preenchimento automático do navegador: `autoComplete="off"` se for), primeiro clique em Excluir depois de fechar diálogo, seletor "Somar no estoque de" por clique, forma de pagamento na conversão de orçamento. Corrigir o que for do sistema; o resto vai para o relatório como "não é defeito". | web |

### Fechamento
| Tarefa | O que fazer |
|---|---|
| T22 Reteste e relatório | Nova rodada da extensão só nos itens deste plano, mais os P2 do resumo; relatório em `docs/relatorio-correcoes-teste-web.md` com o que mudou, como testar (web e app) e o que ficou. |

## Fora deste plano
- **Termos de uso** ("Texto em revisão"): o texto vem do dono do produto; continua pendente até ele mandar.
- **O que o teste não cobriu** (segunda conta e isolamento, funcionários e permissões, `/admin`, Asaas, e-mail, backup, importação, conciliação, 360 px, LGPD): pede outra rodada de teste com mais contas. Não entra aqui porque não achou defeito; fica como próxima rodada de teste.

## Regras para todas as tarefas
- Branch a partir da `main` atualizada, um por tarefa; commits em Conventional Commits; PR com CI verde e merge antes da próxima.
- Mudança de banco é migration nova; nunca editar migration aplicada. Aplicar na produção só depois do merge, como nas fases anteriores.
- Lint, typecheck e testes passando; teste novo para cada bug de conta ou regra (Vitest em `packages/core`, pgTAP no banco, Playwright no fluxo).
