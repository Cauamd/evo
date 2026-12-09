# Plano da Fase 3: novo design + Vender mais + pendências

Status: **aprovado em 09/12/2026**. Ajuste da entrevista de 09/12: Mercado Pago com **conta única do Evo** (repasse manual) em vez de OAuth por empresa; migrations aplicadas em produção após testes. Tarefas bloqueadas por entrada do dono são puladas e listadas no relatório.

Projeto alvo: `/home/enzokuramoto/Documentos/Projetos/Evo` (não o Sobrou). Base: `main` (Fases 1 e 2 já mescladas, PR #23). Referências clonadas em `/tmp/claude-1000/s/011957182374/scratchpad/repos/{evo-sistema,evo-app}`.

## Contexto
O dono mudou o design e acrescentou funções em dois protótipos só de front (localStorage):
- **evo-sistema** (web) é a evolução da `referencia/evo-frontend`, que é a referência visual do Evo web. O commit 148c0d9 traz: planos em 4 níveis com limites e bloqueios, /caixa, /estoque com inventário, /equipe (folha, comissão, vales, recibo), /bem-vindo (perfil do negócio e widgets) e mudanças em venda, produto e configurações. Os tokens visuais não mudaram, só foi acrescentado o CSS dos planos.
- **evo-app** (Next.js + Capacitor) é o novo design do celular: barra inferior com (+), folha lavanda, folhas, deslizar nas linhas, gráficos, busca, tour e biometria. O `apps/mobile` do Evo (Expo) está longe dele na estrutura (só Stack, tudo escuro, sem folhas nem gráficos), mas usa os mesmos tokens.

O pedido é levar tudo isso para o Evo real (Supabase, RLS, web e app juntos) dentro da Fase 3, junto com o que já estava planejado e as pendências.

## Decisões do dono (09/12/2026)
| Tema | Decisão |
|---|---|
| App | Continua em **Expo**. O visual e as funções do evo-app são refeitos em Expo/NativeWind |
| Escopo do app | Visual + funções: funil, fornecedores, relatórios, busca global, tour/checklist, biometria com bloqueio automático |
| Planos | **4 planos** (Essencial grátis com limites, Pro, Completo, Deluxe), mensal/anual, recursos por plano mínimo e níveis por módulo. Substitui a ADR 0017. A ativação continua pelo admin (sem código de ativação adivinhável) |
| Teste grátis | Conta nova tem 14 dias de Deluxe e depois cai no Essencial com limites (sem modo só leitura) |
| Extras | Equipe e folha (pagamento marcado à mão, sem Pix automático), comissão por vendedor, perfil do negócio (/bem-vindo), excluir avisos do sino |
| Gateway | **Mercado Pago**, dinheiro na **conta única do Evo** (repasse manual às empresas). Substitui a ideia de OAuth por empresa |
| Orçamento | Validade padrão de **7 dias**, editável |
| WhatsApp | Link `wa.me` |
| SMTP | **Resend** |

## Princípios (valem para todas as tarefas)
- Regra de negócio no banco: limites de plano, caixa, conversão de orçamento e pagamento ficam em RPC/trigger com `is_member`/`has_role`; o cliente só mostra. Nada de regra só no localStorage.
- Cada tabela nova nasce com `company_id`, índice, RLS e políticas na mesma migration. Migration nova, nunca editar as aplicadas. Tipos regenerados em `packages/core/src/database.types.ts`.
- Visual web: copiar componentes do evo-sistema (mesma estrutura de `components/`) e ligar aos hooks de `packages/data`. Visual app: reproduzir o evo-app com primitivos RN.
- Chaves de módulo continuam em inglês (`packages/core/src/modules.ts`). Módulos novos: `cash` (exige `sales`) e `payroll` (equipe e folha; comissão exige `sales`).
- Uma tarefa por branch/PR, Conventional Commits, CI verde, web e app juntos.

## Tarefas (em ordem)

### T0 Documentação e referências (primeiro passo)
- **Substituir o rascunho em `docs/plano-fase-3.md` por este plano inteiro**: contexto, decisões, princípios, tarefas T0 a T16, entradas do dono e verificação. Status muda de "RASCUNHO" para "aprovado em 09/12/2026". Commit `docs(fase-3): plano com novo design, planos e extras` num branch `docs/f3-plano`.
- Copiar os protótipos para `referencia/evo-sistema` e `referencia/evo-app` (sem `node_modules`, `android/` e `.git`).
- ADRs: 0018 planos e limites (substitui 0017 em parte), 0019 Mercado Pago com OAuth por empresa, 0020 equipe e folha, 0021 design do app (evo-app em Expo).
- Ajustar o `CLAUDE.md` (fases, módulos `cash`/`payroll`, referências de design).

### T1 Planos e limites
- Migration: `subscriptions` ganha `plan` (`essencial|pro|completo|deluxe`), `billing_cycle` (`monthly|yearly`) e `requested_plan` (pedido aguardando confirmação). Novas tabelas `plan_features(feature, min_plan)` e `plan_limits(plan, products, customers, sales_month, users)` vêm semeadas.
- Funções `current_plan(company)` (o teste devolve `deluxe`), `plan_allows(company, feature)` e `module_level(company, module)`.
- Triggers de limite em `products`/`customers`, na contagem mensal de `create_sale` e em `invite-staff`. Erro com código conhecido, que vira o LimitModal.
- `can_write` revisto: o fim do teste não bloqueia mais, só aplica os limites do Essencial.
- Admin: `/admin` define o plano e o ciclo e confirma o pedido.
- `packages/core/src/plans.ts` (preços, recursos, `minPlan`, níveis) é portado do `evo-sistema/lib/plans.ts`. Teste Vitest confere que bate com `plan_features`.
- Web: `/planos` nova (`components/features/plans/*`, CSS `.plan-card`), `SubscribeOverlay` que fecha pelo WhatsApp e deixa "aguardando confirmação", `LimitModal`, `FeatureGate`/`LevelGate` no `LockedModuleModal`, `UpgradeCard` e `PlanFeaturesCard` em Configurações.
- App: tela de planos (carrossel) e o mesmo modal de limite.
- Reaproveitar: `packages/data/src/subscription.tsx`, `apps/web/components/layout/ModuleGate.tsx`, `supabase/tests/assinatura_test.sql` (ampliar).

### T2 Base visual do app (Expo)
- Dependências: `expo-haptics`, `expo-local-authentication`, `expo-screen-capture`, `expo-sharing`, `expo-file-system`, `@gorhom/bottom-sheet`, `react-native-keyboard-controller`, `lucide-react-native` + `react-native-svg`, `react-native-gifted-charts` (sem Skia) e as fontes Inter e IBM Plex Mono via `expo-font`.
- Componentes do evo-app refeitos em `apps/mobile/src/ui/`:
  - casca: `Page` (título que encolhe, folha lavanda de 28 px, sticky/hero/bottomBar), `BottomNav` com abas Expo Router `(tabs)` Início | Vendas | (+) | Clientes | Mais, `QuickMenu` e `MoreMenu`;
  - componentes: `Sheet`, `SwipeRow`, `Wheel`, `Picker`/`CreatableSelect`.
- Háptica onde o evo-app usa. `BackHandler` fecha folha.
- Tokens: completar `packages/ui-tokens` (escala tipográfica, lav-clara, variantes "ink").

### T3 Telas do app no novo visual + funções que faltam
- Migrar as telas existentes para a nova casca: início/dashboard (carrossel de indicadores, gráfico faturamento×lucro, top 5, checklist), vendas (venda em passos na folha, lucro ao vivo), clientes (deslizar: vender/excluir), produtos, estoque, compras, receber, equipe de acesso, configurações. Manter fila offline (`src/lib/fila-vendas.tsx`), fiado, variações e permissões.
- Novas no app: funil (arrastar com gesture-handler ou "Mover para…"), fornecedores, relatório de vendas e de compras com CSV pelo Compartilhar, busca global, tour e checklist.
- Biometria: `expo-local-authentication` + `expo-secure-store`, bloqueio automático (imediato/1/5/15 min via `AppState`), 5 falhas pedem a senha, proteção de tela com `expo-screen-capture`.

### T4 Perfil do negócio
- `companies`: `segment` ampliado para os 8 tipos do `lib/business.ts`, mais `sales_channels text[]`, `pains text[]` e `team_size`.
- `/bem-vindo` na web e no app, depois do cadastro. `useVocab` (cliente/paciente/aluno; produto/serviço), ordem do menu e `ProfileWidgets` no dashboard (gated por `dashboard-completo`), mais `BusinessProfileCard` em Configurações.
- Integrar com `/comecar` (`CompanyProfileCard`) em vez de duplicar.

### T5 Excluir avisos do sino
- `notifications.dismissed_at` e RPC para limpar tudo. X, "Limpar tudo" e "Desfazer" no `Topbar` web e em `avisos` no app.
- Um aviso de estoque volta se o saldo mudar de novo (regra já existente em `20261208000500_auditoria_notificacoes.sql`).

### T6 Orçamentos (T1 do plano antigo)
- `quotes` e `quote_items`, número por empresa, status (rascunho, enviado, aprovado, pago, vencido, recusado), validade de 7 dias (padrão em `companies.settings`). Telas web e app.

### T7 Link público e aprovação
- Rota `/o/[codigo]` sem login, mostra só o primeiro nome. Aprovar ou recusar por RPC `security definer` com data e IP em auditoria. Padrão: comprovante `/r/[codigo]` (ADR 0012).

### T8 Conversão em venda
- RPC `convert_quote_to_sale`, que reaproveita a lógica de `create_sale` (estoque, ficha técnica, caixa), bloqueia orçamento vencido e é idempotente.

### T9 WhatsApp
- Botão `wa.me` com a mensagem e o link no orçamento, no comprovante e no recibo. Função pura em `packages/core`.

### T10 Caixa, contas a pagar e pedido de compra
- `cash_sessions` e `cash_entries`: abrir com troco, sangria/suprimento com motivo, lançamento automático pela venda (por forma de pagamento) e estorno no `cancel_sale`, fechamento esperado×contado (nível Avançado).
- Regras portadas de `evo-sistema/lib/domain/cash.ts` para `packages/core`. Tela `/caixa` web e app.
- Contas a pagar básicas (recurso do Completo): `payables`.
- Pedido de compra: status `ordered` em compras, sem entrada no estoque até receber.

### T11 Inventário e código de barras
- Contagem em lote (`stock_count` agrupado sobre `adjust_stock`, auditado) e `MoveForm` do evo-sistema na web.
- App: leitor por câmera (`expo-camera`) em produto, venda e contagem. `products.barcode` com índice único por empresa.

### T12 Equipe e folha + comissão
- `employees` (nome, função, CPF, telefone, chave Pix, tipo fixo/diária/comissão, valor, % de comissão, dia de pagamento, ativo, vínculo opcional com `company_members`), `payroll_payments` (agendado, pago, cancelado) e `payroll_advances` (vales e descontos).
- `sales.seller_id` e campo "Quem vendeu".
- Cálculo portado de `lib/domain/payroll.ts` para `packages/core`. "Marcar como pago" é feito à mão. Recibo público `/recibo/[codigo]`, com marca d'água fora do Pro.
- CPF e Pix só para o dono (RLS `has_role owner` + view mascarada). Nada de pagamento pela conta nem limite diário.
- Telas `/equipe` (abas Agenda, Pessoas, Vales, Configurar) web e app.

### T13 Relacionamento e lucro
- Lembretes de aniversário e cliente parado (avisos), melhores clientes e lucro bruto no resumo. O custo continua só para quem pode (ADR 0007).

### T14 Pagamento pelo link (Mercado Pago)
- Edge Functions:
  - `mp-oauth-start` e `mp-oauth-callback`: conectar a conta e renovar o token;
  - `mp-create-payment`: preferência com Pix e cartão para o orçamento aprovado;
  - `mp-webhook`: valida `x-signature`, é idempotente por id do evento e chama `convert_quote_to_sale` como pago.
- Tokens em `payment_accounts` sem acesso do cliente (só `service_role`, criptografados com Vault).
- Botão "Conectar Mercado Pago" em Configurações (web e app).

### T15 Pendências da Fase 2
- SMTP Resend no Supabase Auth do projeto EVO (`orxyyorkdbmnlygpcjqa`) e confirmação por e-mail religada (apagar a nota de memória do autoconfirm). O convite `invite-staff` deve funcionar.
- Outras pendências: e-mail do admin em produção, `EXPO_PUBLIC_WEB_URL` com o domínio real, variáveis na Vercel e teste em celular real.

### T16 Fechamento
- `docs/relatorio-fase-3.md` (entregas, como testar na web e no app, pendências e riscos), ADRs finais e PR para `main`.

## O que preciso de você durante a execução
- **T14:** app criado no painel de desenvolvedores do Mercado Pago (client id/secret, URL de retorno) e conta de teste.
- **T15:** conta Resend, domínio verificado e API key; e-mail do admin; domínio de produção.
- **T11/T3:** teste em celular real (câmera e biometria não dão para testar nesta máquina).
- Migrations em produção só depois de cada PR aprovado.

## Verificação
- Por tarefa: `pnpm lint && pnpm typecheck && pnpm test` (Vitest em `packages/core`: planos, limites, caixa, folha, orçamento, WhatsApp).
- pgTAP em `supabase/tests/` para cada tabela e RPC nova (isolamento empresa A×B, limites por plano, `convert_quote_to_sale` idempotente, estorno no caixa, CPF só para o dono). Roda no CI, porque não há Docker nem Supabase CLI local.
- Playwright (CI): cadastro → /bem-vindo → limite do Essencial → orçamento → link público → aprovar → venda com estoque baixado → caixa com o lançamento.
- Webhook: teste Deno da assinatura + pgTAP do RPC com evento simulado, e evento real no sandbox do Mercado Pago quando as credenciais chegarem.
- App: `pnpm --filter @evo/mobile typecheck` e lint; teste manual com `expo start`/dev client em emulador e depois em celular real (biometria, câmera, háptica).
- Visual: comparar prints da web com o evo-sistema (`scripts/shots*.mjs`) e do app com o evo-app (`scripts/shots-mobile.mjs`).
