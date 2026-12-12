# Plano de correções: vistoria, melhorias e o que falta

Status: **aprovado em 12/12/2026**. Cada tarefa concluída marca o seu item neste documento. Tarefas bloqueadas por entrada do dono são puladas e listadas no relatório (`docs/relatorio-correcoes.md`).

## Contexto
A vistoria de 12/12/2026 achou 16 erros: graves (dinheiro e segurança), médios e menores. Achou também melhorias e itens que faltam para fechar a Fase 3 e o PDF (exclusão de conta LGPD, termos, telas do app, HIS-05, COM-04, Mercado Pago e Resend). E achou um risco imediato: as 14 branches do novo visual do app existiam só numa máquina. Este plano resolve tudo em tarefas pequenas, uma branch e um PR por tarefa (CLAUDE.md), começando pelo commit e envio do app.

## Decisões do dono (entrevista de 12/12/2026)
| Tema | Decisão |
|---|---|
| Envio do app | Commit do app.json, push de todas as branches, **um PR só** da `feat/app-v12-acabamento` para a `main` |
| Exclusão (LGPD) | **Prazo de 30 dias**: o dono pede (senha + digitar EXCLUIR), recebe a exportação, a empresa fica bloqueada e é apagada no 30º dia. Dá para desistir nesse prazo. O funcionário exclui só a própria conta |
| Plano por módulo | Fora do plano: **lê, mas não grava** (erro 53400 com aviso de upgrade) |
| Venda com data antiga | Aceita até **7 dias** para trás. Mais antiga entra com a data de hoje e uma observação com a data original |
| Preço e desconto | Permissão nova **"Dar desconto e mudar preço"**, desligada por padrão para o funcionário |
| Abusos | Teste grátis **só na 1ª empresa** da pessoa, **até 5 empresas** por pessoa, **10 convites/hora** por empresa e reenvio do mesmo e-mail no máximo a cada 10 min |
| Telas novas no app | Criar/editar orçamento, perfil do negócio, configurações + assinatura (com exclusão), auditoria e importar |
| Termos e privacidade | Páginas criadas agora com aviso "texto em revisão"; o texto vem do dono depois |
| Mercado Pago e Resend | **Por último**, quando houver credenciais |

Regras que valem para todas as tarefas: migration nova (nunca editar aplicada), RLS + índice em `company_id` em toda tabela nova, tipos regenerados em `packages/core/src/database.types.ts`, web e app juntos, `pnpm lint && pnpm typecheck && pnpm test` sem erros, pgTAP para cada regra de banco, Conventional Commits. As migrations entram em produção (projeto EVO) só depois do PR mesclado e **com aviso antes**, como nas fases anteriores.

## Achados da vistoria
| # | Achado | Gravidade | Onde | Tarefa |
|---|---|---|---|---|
| 1 | Fila offline do app grava cópia antiga e pode perder ou duplicar venda | grave | `apps/mobile/src/lib/fila-vendas.tsx` | T1 |
| 2 | `create_sale` aceita `sold_at` antigo e burla o limite mensal | grave | `supabase/migrations/20261208000200_variacoes_ficha_tecnica.sql` | T1 |
| 3 | Reenvio do mesmo id de venda estoura `unique_violation` em vez de devolver `duplicate` | grave | idem | T1 |
| 4 | Fiado recebido não entra no caixa nem no esperado | grave | `receivable_payments`, `cash_expected`, `cash_on_sale_cancel` | T2 |
| 5 | Gatilhos do caixa dependem do usuário logado (`module_enabled`) e falham no webhook | grave | migrations do caixa | T2 |
| 6 | Reativar produto ou cliente passa por cima do limite do plano | grave | `enforce_plan_limit` | T3 |
| 7 | Limite de usuários conta membros inativos | médio | `enforce_plan_limit` | T3 |
| 8 | Módulo fora do plano ainda grava (estoque, compras, fornecedores, funil) | grave | `adjust_stock`, `create_purchase`, `suppliers`… | T3 |
| 9 | Convite acima do limite não abre o aviso de upgrade | médio | `supabase/functions/invite-staff`, `packages/data/src/company.tsx` | T3 |
| 10 | Teste grátis a cada empresa nova e sem teto de empresas por pessoa | grave | `create_company`, `subscriptions_start_trial` | T4 |
| 11 | Convites sem limite de envio | médio | `supabase/functions/invite-staff` | T4 |
| 12 | IP do aprovador de orçamento aceito do cliente (falsificável) | grave | `decide_quote`, `apps/web/app/o/[codigo]/actions.ts` | T5 |
| 13 | `price_cents` e `notes` da assinatura legíveis por quem não é dono | grave | tabela `subscriptions` | T5 |
| 14 | Endereços de retorno com `https://*.vercel.app/**` e sem cabeçalhos de segurança | médio | `supabase/config.jsonc`, `apps/web/next.config.ts` | T5 |
| 15 | Web mostra plano do protótipo (localStorage) e tem código morto e 22 avisos de lint | menor | `Topbar.tsx`, `UpgradeCard.tsx`, `lib/store/*`, `lib/seed.ts` | T6 |
| 16 | Aniversário falha na virada do ano; faltam testes de isolamento de `cash_sessions` e `quote_items`; `no-explicit-any` fora do app; app dev colide com o app final | menor | `refresh_notifications`, `apps/mobile/eslint.config.js`, `app.config.js` | T7 |

## Etapa 0: commit e envio (antes de tudo)
- [x] Preparar a máquina: pnpm 12.8.1 e GitHub CLI. O `gh auth login` é feito pelo dono.
- [x] Na `feat/app-v12-acabamento`: commit do `apps/mobile/app.json` (`chore(app): projeto EAS e owner no app.json`).
- [x] Rodar `pnpm lint`, `pnpm typecheck`, `pnpm test` e `expo export --platform android` na v12.
- [x] `git push -u origin` em todas as branches da pilha: `docs/app-plano`, `fix/app-rotas-protegidas`, `chore/app-v0-preparacao`, `feat/app-v1-fundacao` … `feat/app-v12-acabamento`.
- [x] Abrir **um PR** `feat/app-v12-acabamento → main`, com a descrição vinda do `docs/relatorio-app-visual.md`, e acompanhar o CI.
- [x] O merge é do dono. As tarefas seguintes nascem da `main` já com o app; se o merge demorar, nascem da `feat/app-v12-acabamento`.
- [x] Este documento: branch `docs/plano-correcoes`, commit `docs: plano de correcoes da vistoria`, push e PR para a `main`.

## Etapa 1: erros graves

### T1 `fix/venda-offline-segura` (banco + app)
- [x] Migration `…_venda_idempotente_e_data.sql`: recria `create_sale` a partir da última versão em `supabase/migrations/20261208000200_variacoes_ficha_tecnica.sql`, com duas mudanças:
  - `sold_at` aceito só entre `now() - 7 dias` e `now()`. Mais antiga vale `now()` e ganha a observação "Venda feita em dd/mm/aaaa (registrada depois)";
  - o insert em `sales` captura `unique_violation` no id e devolve `duplicate: true`, igual ao reenvio.
- [x] `apps/mobile/src/lib/fila-vendas.tsx`: uma fila única de operações (cadeia de Promise). `registrar`, `sincronizar` e `descartar` passam a rodar uma de cada vez. Cada gravação relê o AsyncStorage e remove pelo id, em vez de gravar a cópia antiga. A venda duplicada que volta do servidor conta como enviada.
- [x] pgTAP: data de 10 dias atrás vira hoje com a observação, data de 3 dias é aceita, mesmo id duas vezes devolve `duplicate`. Também conferir que o limite mensal não é mais burlado com data antiga.

### T2 `fix/caixa-fiado`
- [x] Migration `…_caixa_fiado.sql`:
  - `cash_entries.kind` ganha `'receivable'`;
  - gatilho `after insert` em `receivable_payments` lança no caixa aberto (forma do recebimento, `sale_id` da venda);
  - `cash_expected` soma o `'receivable'` em dinheiro;
  - `cash_on_sale_cancel` estorna também os `'receivable'` da venda.
- [x] Os gatilhos do caixa deixam de usar `module_enabled` (que depende do usuário logado) e passam a conferir `company_modules` direto. Assim funcionam no webhook do Mercado Pago.
- [x] `packages/core/src/cash.ts`: rótulo "Fiado recebido" e totais. Telas `/caixa` (web) e `caixa.tsx` (app) mostram a linha nova.
- [x] pgTAP: fiado de R$ 50 em dinheiro com caixa aberto faz o esperado subir R$ 50; cancelar a venda estorna.

### T3 `fix/limites-e-planos-no-banco`
- [x] Migration `…_limites_planos.sql`:
  - `enforce_plan_limit` roda também em `update of active`, quando reativa (`old.active = false and new.active`) produtos e clientes;
  - o limite de usuários conta só membros ativos + convites pendentes;
  - função `module_writable(company, key)` = `module_enabled` **e** `module_level(company, key) is not null`. Ela entra nas escritas de estoque (`adjust_stock`, `set_initial_stock`, contagem), compras e fornecedores (`create_purchase`, `receive_purchase`, cancelamento, políticas de insert/update de `suppliers`) e funil (gatilho em `customers` quando `stage` muda);
  - erro `53400` com `hint` = chave do módulo. A leitura continua liberada. Relatórios só leem, então seguem bloqueados só na tela.
- [x] `packages/data/src/errors.ts`: `moduleLockedOf(e)` ao lado de `limitKindOf`. A web (`LimitModal`/`LockedModuleModal`) e o app (aviso de limite) abrem o aviso de upgrade.
- [x] `supabase/functions/invite-staff/index.ts`: erro `53400` vira HTTP 409 com `{ code: '53400', hint: 'users' }`. Em `packages/data/src/company.tsx`, o convite lança `DataError` com esse código para abrir o LimitModal.
- [x] pgTAP (ampliar `planos_test.sql`): reativar acima do limite falha; membro inativo não conta; no Essencial, `adjust_stock` falha com 53400 e o `select` de `stock_movements` funciona.

### T4 `fix/abusos-de-conta`
- [x] Migration `…_abusos_conta.sql`:
  - `create_company` recusa a 6ª empresa em que a pessoa é dona;
  - `subscriptions_start_trial` só dá o teste se o criador não tem outra empresa criada antes. Se tem, nasce `status 'active'`, `plan 'essencial'`, sem `paid_until`;
  - tabela `invite_sends(company_id, email, sent_at)` com RLS, índice e sem acesso do cliente, mais o RPC `register_invite_send(company, email)` (só dono): 10 por hora por empresa e 1 a cada 10 min por e-mail, erro `54000` com mensagem em português.
- [x] A Edge Function `invite-staff` chama `register_invite_send` antes de enviar e responde 429 com a mensagem.
- [x] pgTAP para os três limites. ADR 0022 com limites e abusos de conta.

### T5 `fix/seguranca-links-e-assinatura`
- [x] **Orçamento**: nova migration recria `decide_quote(p_code, p_approve, p_ip, p_server_key)`:
  - só confia em `p_ip` se `p_server_key` bater com um segredo do Supabase Vault (`quote_decide_key`);
  - sem a chave, grava o IP como "não verificado".
  - A ação do servidor em `apps/web/app/o/[codigo]/actions.ts` lê o IP do `x-real-ip` da Vercel e manda a chave (`QUOTE_DECIDE_KEY`, variável só do servidor, nunca `NEXT_PUBLIC`).
  - Sem `service_role` na web. Fica registrado na ADR 0023.
- [x] **Assinatura**: `revoke select on subscriptions` e `grant select` só nas colunas sem `price_cents` e `notes`. O valor continua por `my_subscription` (só para o dono). Conferir que nenhuma tela lê essas colunas direto.
- [x] **Endereços de retorno**: tirar `https://*.vercel.app/**` do `supabase/config.jsonc` e colocar só o padrão do projeto na Vercel e o domínio real. A mesma troca no painel de produção é do dono (passo a passo no relatório).
- [x] **Cabeçalhos** em `apps/web/next.config.ts` (`headers()`): `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` (`no-referrer` em `/r`, `/o`, `/recibo`) e `Permissions-Policy` mínima.
- [x] pgTAP: anon com IP falso e sem chave grava "não verificado"; funcionário não lê `price_cents`.

## Etapa 2: erros menores e limpeza

### T6 `fix/web-plano-real-e-limpeza`
- [x] `Topbar.tsx` (UserMenu) e `UpgradeCard.tsx` passam a ler a assinatura real (`useSubscription` de `packages/data/src/subscription.tsx` e `PLANS` de `packages/core/src/plans.ts`). O card some no Deluxe e a contagem de teste vem de `days_left`.
- [x] Apagar o código morto do protótipo: `apps/web/lib/seed.ts`, `lib/store/{db,products,customers,sales,suppliers,purchases,lists}.ts`, `components/features/settings/ListsManager.tsx`, `lib/stockAlerts.ts`, a parte de planos de `lib/plans.ts` e `plan`/`trialStartedAt` de `lib/store/ui.ts`. `sameText` vai para `lib/format.ts`; `EVO_CONTACT` fica.
- [x] `cadastro/page.tsx`: tirar `db.resetToSample()` e o `plan: "teste"` local.
- [x] Zerar os 22 avisos de lint da web: `SaleForm` (estado inicial por `key`/reset ao abrir), `Modal` (ref atualizado em efeito), `Combobox` (`aria-invalid`), imports sem uso.

### T7 `fix/miudezas-banco-e-app`
- [x] Aniversário na virada do ano: `refresh_notifications` calcula a **próxima** data do aniversário (este ano ou o próximo); `dedupe_key` com o ano dessa data.
- [x] pgTAP de isolamento para `cash_sessions` e `quote_items` (padrão de `isolamento_test.sql`).
- [x] `apps/mobile/eslint.config.js`: a regra `no-explicit-any` com `files: ['**/*.ts', '**/*.tsx']`.
- [x] `apps/mobile/app.config.js`: no `APP_VARIANT=development`, `android.package = com.evo.app.dev` e nome "(dev)", para instalar junto com o app final.
- [x] `eas.json`: documentar no `docs/teste-app.md` as variáveis `EXPO_PUBLIC_*` a criar na EAS para `preview` e `production` (os valores são do dono).

## Etapa 3: melhorias de regra

### T8 `feat/permissao-desconto`
- [x] Migration:
  - `discount_prices` entra na lista de `can()` e em `set_company_settings`;
  - `create_sale` (versão do T1): sem a permissão, o preço unitário tem que ser o `price_cents` do produto e não pode haver desconto de item nem da venda;
  - `save_quote`: mesma regra;
  - `convert_quote_to_sale` ativa `set_config('evo.preco_do_orcamento', 'on', true)` para converter o orçamento já aprovado com os preços dele.
- [x] `packages/core` (lista e rótulo das permissões), web (`SaleForm`, formulário de orçamento, configurações de permissões) e app (nova venda, orçamento): sem a permissão, preço e desconto ficam só para leitura.
- [x] pgTAP: funcionário sem permissão com desconto falha, com permissão passa, dono sempre passa.
- [x] ADR 0024 e linha nova no CLAUDE.md (perfil do funcionário).

## Etapa 4: o que falta (produto)

### T9 `feat/lgpd-exclusao`
- [x] Migration `…_exclusao_conta.sql`:
  - `companies.deletion_requested_at` e `deletion_scheduled_for`;
  - RPCs `request_company_deletion(company, confirm)` (só dono, `confirm = 'EXCLUIR'`, agenda +30 dias, auditoria) e `cancel_company_deletion(company)`;
  - `can_write` passa a falso enquanto a exclusão está marcada; a leitura continua, para exportar;
  - `admin_list_companies` mostra a data marcada.
- [ ] Edge Functions: **(Não feito assim: ver `docs/relatorio-correcoes.md`, desvio 1: `pg_cron` direto no banco; limpeza do Storage pendente.)**
  - `purge-companies`: apaga as pastas da empresa em `product-photos` e `company-logos` e depois a empresa (cascade). Roda todo dia pelo `pg_cron` + `pg_net`, com a chave só no Vault;
  - `delete-account`: o usuário apaga a própria conta. Recusa se ele for o único dono de uma empresa ainda não excluída.
- [ ] A senha é conferida no cliente (`signInWithPassword`) antes de chamar. **(Não feito: ver relatório, desvio 2.)**
- [x] Telas: seção "Excluir empresa" e "Excluir minha conta" em Configurações na web, com os botões de exportação de `export_company_data` antes. Faixa "Exclusão marcada para dd/mm/aaaa · Desistir" no topo. A tela do app vem no T12.
- [x] pgTAP: só o dono pede; escrita bloqueada; desistir libera; o purge apaga só as vencidas.
- [x] ADR 0025 e linha no CLAUDE.md (LGPD).

### T10 `feat/termos-privacidade`
- [x] `/termos` e `/privacidade` na web, públicas, no visual das páginas `/r`, com o aviso "Texto em revisão". Os links do cadastro (web) passam a abrir essas páginas; no app, abrem o endereço da web.
- [x] Guardar `terms_accepted_at` no `user_metadata` no cadastro.

### T11 `feat/historico-cliente-precos-fornecedor` (HIS-05 e COM-04)
- [x] HIS-05: a ficha do cliente (web `clientes/[id]` e app) ganha a seção "Orçamentos e pendências", com orçamentos abertos/aprovados e fiados em aberto. Hooks novos em `packages/data/src/customers.tsx`, reaproveitando `quotes.tsx` e `receivables.tsx`.
- [x] COM-04: RPC `product_supplier_prices(p_product)` (só quem vê custo + módulo Compras) com o último custo por fornecedor e a data, tirado de `purchase_items`/`purchases`. Seção "Preço por fornecedor" na ficha do produto (web e app). Com pgTAP.

### T12 telas que faltam no app (uma branch por tela, visual de `apps/mobile/src/ui/evo` e `ui/casca`)
- [x] `feat/app-orcamento-criar`: criar e editar orçamento em folha com passos, igual à nova venda (`save_quote` de `packages/data/src/quotes.tsx`).
- [x] `feat/app-perfil-negocio`: `/bem-vindo` depois do cadastro (`packages/core/src/profile.ts`).
- [x] `feat/app-configuracoes`: dados da empresa, permissões do funcionário (com a nova de desconto), política de estoque, assinatura, exportar dados e exclusão (T9).
- [x] `feat/app-auditoria`: lista só para consulta.
- [x] `feat/app-importar`: escolher arquivo com `expo-document-picker` (dependência nova, grátis do Expo, aprovada na entrevista). Ler CSV com `papaparse`; XLSX com `read-excel-file` se rodar no Hermes, senão só CSV com aviso. A conversão das linhas fica na regra pura já existente em `packages/core/src/importacao.ts`.

### T13 `feat/perfil-widgets-vocabulario`
- [x] `ProfileWidgets` no dashboard (só com `dashboard-completo`) e `useVocab` (cliente/paciente/aluno; produto/serviço) nos títulos e menus da web e do app.

## Etapa 5: com credenciais (por último)
### T14 Mercado Pago e T15 Resend
- [ ] T14 e T15 seguem o `docs/plano-fase-3.md` (T14 e T15) e a ADR 0019. O gatilho de caixa já fica pronto para o webhook no T2. Começam quando o dono tiver a conta do Mercado Pago e a chave do Resend com domínio verificado. Os segredos são gravados direto no Supabase e na Vercel.

## Fechamento
- [x] `docs/relatorio-correcoes.md`: o que foi feito, como testar na web e no app, pendências e riscos.
- [x] O roteiro `docs/teste-app.md` ganha as telas novas (seções V13 a V18, cada uma na branch da sua tela).
- [x] Propostas de mudança no CLAUDE.md (no relatório; aguardam aprovação): permissão de desconto, LGPD, limites e pg_cron.

## O que depende do dono
- `gh auth login`, mesclar o PR do app e os PRs seguintes.
- Conferir os endereços de retorno no painel do Supabase de produção (T5).
- Criar a variável `QUOTE_DECIDE_KEY` na Vercel e o segredo no Vault (os nomes vêm no relatório, o valor é do dono).
- Textos de Termos e Privacidade; credenciais do Mercado Pago e do Resend; e-mail do admin; domínio; um Android real para o roteiro de teste.

## Verificação
- Em cada tarefa: `pnpm lint && pnpm typecheck && pnpm test`, e `pnpm --filter @evo/mobile exec expo export --platform android` quando mexer no app.
- O pgTAP roda no CI (job "Banco"; não há Docker na máquina de desenvolvimento), com testes novos em `supabase/tests/` para cada regra acima.
- O Playwright no CI ganha casos: funcionário sem permissão não muda preço; aviso de limite no convite; exclusão marcada e desistência; termos abrindo do cadastro.
- **App:** build de desenvolvimento (EAS) e roteiro `docs/teste-app.md` num Android real. Itens críticos:
  - fila offline: vender sem internet, vender de novo enquanto sincroniza e conferir que nada some;
  - câmera, biometria e importar arquivo.
- **Produção:** depois de cada merge, a migration é aplicada no projeto EVO (com aviso antes) e conferida com `get_advisors` (segurança) do Supabase.
