# Plano da Fase 4: plano Deluxe completo

Status: **aprovado em 14/12/2026**, com as quatro propostas de "Para aprovar". ADRs 0027 a 0032.

Base: `main` depois do PR #85 (todas as correções do teste do app mescladas). Referência: protótipo `Cauamd/evo-sistema`, commit `30ecbef` ("Plano Deluxe completo e correção de marca, login e acesso de funcionários", 08/12/2026), clonado em `scratchpad/repos/evo-sistema`. A Fase 3 portou até o commit `148c0d9`.

## Contexto
O commit `30ecbef` muda 100 arquivos do protótipo (cerca de 9.500 linhas). Ele traz:
- **Nove telas novas:** Cobranças, Conciliação, DRE e fluxo de caixa, Unidades, Meu site, Perfil e marca, Implantação, Suporte e Meu painel.
- **Menu lateral em seções:** Operação, Financeiro, Equipe e Minha empresa. Os itens de plano superior aparecem com cadeado e levam a uma prévia bloqueada.
- **Marca própria:** logo, cores, tema, fonte, cantos e densidade aplicados por variáveis CSS (`--brand*`). Os componentes deixam de usar cores fixas.
- **Acessos de funcionário:** perfis Gerente, Vendedor, Caixa, Estoquista e Personalizado. Cada tela tem as permissões ver, criar, editar e excluir. Há quatro permissões especiais: ver lucro e custo, dar desconto, fechar caixa e ver relatórios. O dono também pode bloquear, desbloquear e remover o acesso.
- **Componente `<Switch>`**, meta por funcionário e unidade no cadastro do funcionário.

O protótipo só roda no front, com dados no `localStorage`. As integrações dele são de mentira: gateway, envio de WhatsApp, publicação do site, domínio e backup. As correções do login de funcionário (PBKDF2 no navegador, seletor instável) não se aplicam ao Evo: no Evo o login é sempre pelo Supabase Auth.

O `packages/core/src/plans.ts` já lista todos esses recursos com `minPlan` (Completo ou Deluxe), mas nenhum está construído. Esta fase constrói cada um de verdade: banco, RLS, web e app.

## Decisões do dono (13/12/2026)
| Tema | Decisão |
|---|---|
| Escopo | Fase 4 completa, em tarefas pequenas (1 PR cada, web e app juntos) |
| Cobranças | Feitas na **conta do próprio cliente** no gateway. O Evo não recebe nem repassa dinheiro. **Substitui a ADR 0019** (Mercado Pago na conta única do Evo) |
| Gateway | **Asaas** primeiro. A chave da API do cliente fica só no servidor; a baixa vem por webhook |
| Lembretes | **Fila com link `wa.me`**: o Evo monta os lembretes de antes, do dia e de depois do vencimento, e o dono toca para enviar. Sem API paga do WhatsApp |
| Funcionário | Continua o **convite por e-mail** (Supabase Auth). Entram os perfis prontos, as permissões por tela e por funcionário, e bloquear ou remover acesso |
| Meu site | Publicado num **endereço do Evo** (`/site/<nome>`). Domínio próprio fica para uma tarefa futura |
| App | **Uso no app, ajuste na web.** No app: Cobranças, DRE e fluxo (consulta), Meu painel, escolha da unidade, Suporte e marca aplicada. Só na web: Conciliação, editor do site, editor da marca e Implantação; no app, essas telas mostram "Abra no computador". Exceção registrada em ADR |
| Backup | **Arquivo criptografado** baixado pelo dono, **cópia diária** da empresa no Storage (últimos 7 dias) e **histórico de alterações** com antes e depois. Sem serviço pago novo |
| Suporte | Chamados e pedidos de treinamento chegam no **`/admin`**. O cliente vê a resposta e o prazo no sistema e recebe aviso por e-mail (Resend) |

## Princípios (valem para todas as tarefas)
- Regra de negócio no banco. Plano (`plan_allows`), módulo, perfil e permissão do funcionário são checados em RLS e RPC; a tela só mostra. Nada fica só no cliente.
- Tabela nova nasce com `company_id`, índice, RLS e políticas na mesma migration. Migration sempre nova. Tipos regenerados em `packages/core/src/database.types.ts`. Dinheiro em centavos (`bigint`).
- Segredos (chave do Asaas, token do webhook) **nunca** vão para o cliente. A chave fica guardada cifrada no banco ou no Vault, e só Edge Functions a leem. Na tela aparecem só os 4 últimos caracteres.
- Regra pura (DRE, fluxo de caixa, leitura de OFX e CSV, agenda de lembretes, prazo em horas úteis, diferença entre versões) vai para `packages/core`, com Vitest.
- Visual web: componentes copiados do `evo-sistema` (mesma estrutura de `components/`) e ligados aos hooks de `packages/data`. Visual app: as mesmas telas refeitas com os primitivos de `apps/mobile/src/ui/evo`.
- Recurso de plano superior: o item aparece no menu com cadeado e abre a prévia bloqueada (`LockedModuleModal` do protótipo, junto do `LimitModal` que o Evo já tem).
- Uma tarefa por branch e PR, Conventional Commits, CI verde. As migrations vão para produção só depois do merge e com aviso ao dono.

## Tarefas (em ordem)

### T0 Documentação e referências
- Este plano aprovado. Copiar o protótipo para `referencia/evo-sistema`, sem `node_modules` e sem `.git`; a pasta é ignorada pelo git.
- ADRs:
  - **0027** cobrança na conta do cliente com Asaas (substitui a 0019);
  - **0028** lembretes pela fila com `wa.me`;
  - **0029** telas Deluxe: uso no app, ajuste na web;
  - **0030** permissões por funcionário e perfis;
  - **0031** backup e histórico de alterações;
  - **0032** suporte e implantação pelo `/admin`.
- Ajustar o `CLAUDE.md`: Fase 4, módulos novos, exceção das telas só na web e chave de gateway só no servidor.

### T1 Base visual: marca por variáveis, Switch e menu em seções
- Web:
  - `globals.css` com as variáveis `--brand*`, `--ring` e `--switch-off`, com os valores do padrão Evo (sem marca própria, nada muda na tela);
  - abas, chips, caixas de marcação, barra de progresso, gráficos e foco passam a usar essas variáveis;
  - componente `Switch`;
  - `nav.ts` com seções e os campos `feature`, `perm`, `ownerOnly` e `staffOnly`;
  - Sidebar, Topbar e CommandMenu seguem o menu novo;
  - em `/planos`, cada recurso leva à tela dele (`FEATURE_HREF`).
- App: tokens de marca no tema do NativeWind (mesmos nomes) e "Mais" agrupado pelas mesmas seções.
- Sem banco. Teste: snapshot do menu por plano e por perfil.

### T2 Permissões por funcionário e perfis
- Migration:
  - `company_members.permissions jsonb` (por tela: ver, criar, editar, excluir; mais as especiais `see_costs`, `discount_prices`, `close_cash` e `see_reports`) e `company_members.profile` (`manager|seller|cashier|stock|custom`);
  - as 5 permissões atuais, que hoje valem para a empresa inteira (`settings.permissions`), são copiadas para cada funcionário;
  - `can(company, perm)` passa a ler a permissão do membro;
  - nova `can_module(company, module, action)`, usada nas políticas e RPCs das tabelas de cada tela;
  - `company_members.blocked_at` para bloquear o acesso sem apagar;
  - vínculo `employees.member_id` (o funcionário da folha é a pessoa que entra no sistema).
- Web: aba "Acessos" em `/equipe` (`AccessTab` e `AccessSection` do protótipo, sem a parte de usuário e senha): perfil pronto, ajuste fino por tela, bloquear e remover. O convite continua por e-mail.
- App: em "Usuários e convites", escolher o perfil e bloquear. Lucro e custo somem de toda tela sem `see_costs`, inclusive gráficos e exportação (já é assim; conferir as telas novas).
- Testes: pgTAP de cada perfil (o vendedor não ajusta estoque, o caixa fecha caixa, o estoquista não vê vendas) e RLS.
- Dividida em duas entregas (14/12/2026):
  - **T2a**: perfil, permissões e bloqueio por pessoa no banco (`set_member_access`, `set_member_blocked`, `my_access`, `can_screen`), `can()` por pessoa, "Fechar caixa" conferido no banco, perfis exigem o plano Completo (`perfis-acesso`), tela de Acesso na web (Configurações > Usuários e convites) e no app, menu, abas e (+) só com as telas liberadas. As permissões gerais da empresa saem de Configurações. O app já instalado que ainda mexe nelas aplica a mudança a todos os funcionários.
  - **T2b**: o banco confere a tela e a ação (`can_screen`) nas políticas e RPCs de cada tabela, mais "Ver relatórios" nos relatórios, e o vínculo `employees.member_id`.

### T3 Meu painel do funcionário e metas
- Migration:
  - `employees.goal_cents` (meta do mês);
  - tabela `staff_tasks` (tarefa do dia que o dono passa ao funcionário, com feito ou não feito);
  - RPC `my_panel(company)` com vendas de hoje e do mês, comissão do período, progresso da meta e próximos pagamentos.
- Web: `/meu-painel` (só para funcionário; o dono pode ver o painel de cada um). App: o Início do funcionário mostra o mesmo painel.

### T4 Unidades (filiais)
- Migration:
  - tabela `units` (nome, endereço, responsável), limitada pelo plano (Deluxe: 2) em `plan_limits` (erro 53400);
  - toda empresa ganha uma "Unidade principal", e os dados atuais vão para ela;
  - `unit_id` em `sales`, `stock_movements`, `cash_sessions`, `employees`, `purchases` e nas despesas da T5;
  - saldo por unidade (`stock_levels` por produto e unidade; o total continua sendo a soma);
  - RPC `transfer_stock` (sai de uma, entra na outra, com motivo e auditoria);
  - `create_sale` e o caixa recebem a unidade.
- Web: `/unidades` (lista, visão consolidada do mês com total e lucro por unidade, transferência de estoque) e seletor "Todas | Unidade X" na Topbar, que filtra vendas, estoque, caixa e dashboard.
- App: seletor de unidade no Início, e a venda registra a unidade escolhida.
- Testes: pgTAP de transferência, do saldo por unidade e do limite do plano. É a tarefa mais arriscada; pode virar duas (banco e telas).

### T5 DRE e fluxo de caixa
- Migration:
  - tabela `expenses` (descrição, categoria, fixa ou variável, recorrência nenhuma, semanal ou mensal, data inicial, fim, unidade, paga ou não);
  - saldo inicial em `settings.finance.opening_balance_cents`;
  - RPCs `finance_dre(company, from, to, unit)` (receita bruta, descontos, receita líquida, custo das mercadorias, lucro bruto, despesas por categoria, lucro líquido, margens) e `cash_flow(company, from, to)` (realizado: vendas recebidas, compras pagas, contas e despesas pagas; projetado: a receber, contas a pagar, despesas recorrentes, pagamentos da equipe);
  - aviso do primeiro dia projetado com saldo negativo.
- As contas a pagar (`payables`) continuam sendo contas avulsas com vencimento. As despesas são o que se repete. As duas entram no fluxo, sem contar duas vezes.
- Core: funções puras `occurrences`, `dre` e `cashFlow` portadas de `lib/domain/finance.ts`, com testes. Web: `/financeiro`. App: consulta (DRE do mês e gráfico do fluxo), sem cadastro de despesa recorrente.

### T6 Conciliação de extrato (OFX e CSV), só na web
- Core: leitura de OFX (SGML e XML) e de CSV (valores e datas nos formatos brasileiro e internacional), hash da linha e sugestão de par por valor e data, portados de `lib/domain/statement.ts`, com testes e os arquivos de exemplo.
- Migration: `statement_imports` e `statement_lines` (hash único por empresa, para não duplicar; status pendente, conciliado, divergente ou ignorado; vínculo com pagamento de venda, compra, conta ou despesa).
  - "Criar lançamento" a partir de uma linha vira despesa ou receita avulsa já conciliada.
  - O arquivo é lido no navegador e só as linhas vão para o banco.
- App: item "Conciliação" com "Abra no computador".

### T7 Cobranças com Asaas na conta do cliente
- **Conexão** (aba "Cobrança" em `/configuracoes`, `GatewayCard` do protótipo):
  - o dono cola a chave da API do Asaas dele (ambiente de teste ou produção);
  - a Edge Function `asaas-connect` valida a chave no Asaas, guarda a chave cifrada (Vault ou `pgsodium`, legível só pelo `service_role`), registra o webhook na conta dele com um token próprio e devolve só os 4 últimos caracteres.
- **Migration:**
  - tabela `charges` (cliente, venda ou fiado de origem, valor, Pix, boleto ou cartão, vencimento, status, `provider_ref`, Pix copia e cola, linha digitável, link, paga em);
  - tabela `gateway_accounts` (provedor, ambiente, últimos 4 caracteres, taxas exibidas, conectada em);
  - "vencida" é calculada na leitura.
- **Edge Functions:**
  - `charge-create` cria a cobrança no Asaas com a chave da empresa;
  - `asaas-webhook` confere o token, guarda o id do evento para não repetir, e no "pagamento confirmado" marca a cobrança como paga e dá baixa no fiado ou na venda de origem, com a mesma regra de `receivable_payments`;
  - `charge-cancel`.
- O Evo nunca vê número de cartão: o cartão é digitado na página do Asaas.
- **Telas:** `/cobrancas` na web (lista, filtros, nova cobrança, detalhes com Pix e boleto, cancelar) e no app (lista, nova cobrança a partir do fiado, compartilhar o link).
- O link de pagamento do orçamento (T14 da Fase 3, nunca feito) passa a usar esta mesma conta.
- Testes: pgTAP da baixa e teste da Edge Function com o webhook simulado. **Precisa de uma chave de teste do Asaas (entrada do dono).**

### T8 Lembretes de cobrança (fila com `wa.me`)
- Migration:
  - `settings.reminders` com as regras (X dias antes, no dia, Y dias depois, horário) e os modelos com `{cliente}`, `{valor}`, `{vencimento}` e `{link}`;
  - tabela `reminder_queue` (cobrança ou fiado, tipo, quando, status pendente, enviado ou cancelado);
  - `customers.reminders_paused`;
  - um `pg_cron` refaz a fila e cria o aviso no sino na hora marcada.
- Core: `reminderSchedule` e `fillTemplate` com testes.
- Web e app: aba "Lembretes" em Cobranças com a fila de hoje. Cada lembrete tem um botão que abre o `wa.me` com a mensagem pronta e marca como enviado. Pausar por cliente fica no detalhe do cliente.

### T9 Marca própria
- Migration:
  - `companies.brand jsonb` (cores principal e secundária, tema `evo|claro|escuro`, fonte, cantos, densidade, dados para o recibo: documento, endereço, telefone, rodapé e agradecimento);
  - logo no Storage (`brand/<company_id>/logo.png`, recortado em quadrado, com limite de tamanho);
  - gravar só com `plan_allows(company, 'marca-propria')`.
- Core: `lib/color.ts` e `lib/brandTokens.ts` (cores derivadas com contraste AA garantido), com testes.
- Web:
  - `BrandProvider` com script inline, para a página não piscar a cor do Evo;
  - aba "Personalização" em `/perfil` com `BrandEditor`, `BrandPreview` e `LogoCropper`;
  - comprovante e recibo públicos com o logo e as cores da empresa.
- App: aplica as cores e o logo, sem editor ("Abra no computador").

### T10 Meu site
- Migration:
  - tabela `sites` (modelo, apelido único, conteúdo: nome, frase, sobre, destaques, galeria, horário, endereço, WhatsApp, formulário de contato, mapa, SEO; publicado ou não), gravada só com `plan_allows(company, 'landing-basica')`;
  - tabela `site_leads` (contatos do formulário, com limite por IP e por hora);
  - imagens no Storage.
- Web:
  - editor em `/site` (modelos, conteúdo, prévia `SitePreview`, publicar);
  - página pública `/site/[apelido]` renderizada no servidor, com o mesmo padrão de segurança do orçamento público (sem dados internos);
  - os contatos recebidos aparecem no sino e numa lista.
- App: ver o link, compartilhar e ver os contatos recebidos.
- Domínio próprio e "Completa" (vitrine e pedido) ficam fora: aparecem com selo "em breve".

### T11 Backup e histórico de alterações
- **Histórico:**
  - tabela `change_history` (entidade, id, campo, antes, depois, quem, quando), preenchida por gatilhos em produtos, preços, estoque, clientes e vendas;
  - retenção escolhida pelo dono (padrão 90 dias), limpa por `pg_cron`;
  - tela com filtro por tipo e o detalhe de antes e depois;
  - "Voltar este campo" para produto e cliente.
- **Arquivo criptografado:**
  - o dono baixa todos os dados da empresa (a mesma exportação da LGPD), cifrados no navegador com uma senha dele (AES-GCM, chave por PBKDF2);
  - a função de conferência abre o arquivo e mostra o resumo.
  - Restaurar um backup inteiro sobre os dados atuais **não** será feito pelo cliente: é pedido ao suporte e feito pelo `/admin`, com confirmação (proposta; ver "Para aprovar").
- **Cópia diária:** `pg_cron` chama uma Edge Function que grava a exportação da empresa no Storage privado (`backups/<company_id>/<data>.json.gz`) e mantém só as últimas 7. Só o dono baixa.
- Web: aba "Segurança" em `/configuracoes`. App: só o histórico (consulta).

### T12 Suporte e implantação
- Migration:
  - `support_tickets` (assunto, descrição, anexo no Storage, prioridade pelo plano, prazo calculado, status aberto, respondido ou resolvido) e `support_replies`;
  - `training_requests` (dia e horário pedidos, status);
  - o prazo em horas úteis (seg a sex, 9h às 18h, `America/Sao_Paulo`) vem do plano: 2h no Deluxe (já anunciado em `plans.ts`); 8h no Completo e 24h no Pro, como no protótipo (ver "Para aprovar").
- Core: `addBusinessHours` com testes (aberto na sexta às 17h com 2h úteis vence segunda às 10h).
- `/admin`: caixa de chamados (ordem por prazo, responder, resolver) e pedidos de treinamento (confirmar horário). O acesso fica registrado em `admin_access_logs`.
- Aviso por e-mail ao cliente quando há resposta: depende do Resend (pendente desde a Fase 3); sem ele, o aviso fica só no sino.
- Web: `/suporte` e `/implantacao` (passos que se marcam sozinhos pelo que já existe no sistema, mais o pedido do treinamento de 1h). App: `/suporte` (abrir e acompanhar chamado); Implantação com "Abra no computador".

### T13 Perfil do dono e configurações
- Web: `/perfil` com "Meu perfil" (nome, telefone, senha pelo Supabase Auth) e "Personalização" (T9); `/configuracoes` com as abas Geral, Cobrança (T7) e Segurança (T11); o checklist e o tour passam a citar as telas novas.
- App: Configurações com os mesmos atalhos.

### T14 Fechamento
- E2E Playwright do fluxo Deluxe: dono cria unidade, vende na unidade 2, vê o consolidado; cria cobrança (Asaas de teste com webhook simulado) e a venda fiado é baixada; conciliação com o `extrato.ofx` de exemplo.
- Testes de RLS em todas as tabelas novas (empresa A não lê nem altera a B).
- `docs/relatorio-fase-4.md` com o que foi entregue, como testar na web e no app, pendências e riscos. Roteiro do app em `docs/teste-app.md`.

## Entradas do dono
- **Chave de teste (sandbox) do Asaas** para desenvolver e testar a T7. Cada cliente usa a dele em produção.
- **Chave do Resend** (pendente desde a Fase 3) para os e-mails de resposta do suporte.
- Horários oferecidos para o treinamento de implantação (padrão proposto: seg a sex, 9h às 17h).

## Para aprovar
1. A ordem acima (T4 Unidades antes de T5 DRE, porque as despesas e o DRE filtram por unidade).
2. Restaurar um backup inteiro só pelo suporte (`/admin`), não pelo cliente.
3. Contas a pagar continuam separadas das despesas recorrentes, e as duas entram no fluxo de caixa.
4. Prazos de resposta do suporte: 2h úteis no Deluxe (já anunciado), 8h no Completo e 24h no Pro (do protótipo; o site só promete o do Deluxe).

## Fora desta fase
Domínio próprio do site, site "Completa" (vitrine e pedido), pagamento da equipe por Pix (`pagamento-equipe-pix`), envio automático pelo WhatsApp (API oficial), extrato puxado direto do banco (Open Finance), segundo gateway (Mercado Pago por empresa), nota fiscal.

## Verificação
Cada tarefa: lint, typecheck, Vitest, pgTAP e Playwright verdes no CI. Funciona na web e no app em celular pequeno, respeitando plano, perfil e unidade. Carregamento, vazio e erro em português.

## Progresso
| Tarefa | Status | PR |
|---|---|---|
| T0 Documentação e referências | feito | #86 |
| T1 Base visual (tokens, Switch, menu em seções) | feito | #87 |
| T2a Acesso por funcionário (perfil, bloqueio, telas, menu) | em revisão | #88 |
| T2b Banco confere tela e ação em tabelas e funções | em revisão | #89 |
| T3 Meu painel do funcionário e metas | em revisão | #90 |
| T4a Unidades: banco, saldo por unidade, transferência e caixa por unidade (ADR 0033) | em revisão | #91 |
| T4b Unidades: tela /unidades, seletor na Topbar e no Início do app, filtros e venda com unidade | em revisão | #92 |
| T5 DRE e fluxo de caixa (despesas, saldo inicial, aviso de saldo negativo; app só consulta) | em revisão | #93 |
| T6 Conciliação de extrato OFX/CSV (web; no app, "Abra no computador") | em revisão | #94 |
| T7 Cobranças com Asaas (conexão, Pix/boleto/cartão, webhook com baixa do fiado; web e app) | em revisão, teste real pendente (chave sandbox do dono) | #95 |
| T8 Lembretes de cobrança (fila com wa.me, pg_cron e aviso no sino; web e app) | em revisão | #96 |
| T9 Marca própria (cores com AA, tema, fonte, recibo e orçamento com a marca; web e app, ADR 0034) | em revisão | #97 |
| T10 Meu site (modelos, conteúdo, prévia, publicar, página pública `/site/[apelido]`, contatos com limite; web e app) | em revisão; domínio próprio e vitrine "em breve" | #98 |
| T11 Backup e histórico (gatilhos, voltar campo, retenção, arquivo cifrado no navegador, cópia diária; aba Segurança; histórico no app) | em revisão; cópia diária depende dos segredos no Vault | #99 |
| T12 Suporte e implantação (chamados com prazo em horas úteis, `/admin/suporte`, treinamento, passos automáticos; suporte no app) | em revisão; e-mail de resposta depende do Resend | #100 |
| T13 Perfil e configurações (`/perfil` com dados e troca de senha conferindo a atual; `/configuracoes` com Geral, Cobrança e Segurança; tour e primeiros passos com o Deluxe; Meu perfil e atalhos no app) | em revisão; no app o e-mail muda só pelo computador | #101 |
| T14 Fechamento (isolamento das tabelas novas, E2E do Deluxe, `relatorio-fase-4.md`, roteiro V20 do app) | em revisão; E2E da cobrança espera a chave do Asaas | #102 |
