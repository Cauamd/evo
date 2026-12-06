# Inventário (Fase 0) — Evo ERP

Data: 06/12/2026. Só leitura; nada foi alterado no Sobrou nem no frontend.
Fontes: `Sobrou/` (projeto reaproveitado), `Evo/referencia/evo-frontend` (clone de Cauamd/evo-sistema), PDFs de prompt, requisitos e lista de funções (`docs/*.txt`).

## 1. Frontend pronto (evo-frontend)

Next.js 16 + React 19 + Tailwind 4, tudo em `localStorage` (zustand persist, seed versionado). Sem Supabase, sem shadcn/ui (componentes próprios em `components/ui`), sem TanStack Query (tem `lib/useQuery.ts` próprio), com RHF + Zod.

| Item | Situação | Ação |
|---|---|---|
| Layout, sidebar, topbar, tema, marca (`components/layout`, `components/brand`) | Serve como está | Manter; menu passa a vir de `company_modules` |
| UI base (`components/ui`: Button, Modal, Table, MoneyInput, Combobox...) | Serve como está | Manter (não trocar biblioteca) |
| Telas: dashboard, vendas, clientes (+ `[id]`), produtos, fornecedores, compras, relatórios de vendas e compras, configurações, planos, login, cadastro | Prontas, ligadas a store local | Trocar `lib/store/*` por hooks de `packages/data` (TanStack Query + Supabase) |
| `lib/store/*` (auth, customers, products, sales, purchases, suppliers, lists, db, ui) | Dados em localStorage | Substituir; `ui` (estado de interface) pode ficar |
| `lib/seed.ts` | Dados de demo (camiseta, boné, caneca, ecobag) | Mover para `supabase/seed.sql` |
| `lib/format.ts`, `profit.ts`, `insights.ts`, `stockAlerts.ts`, `validators.ts` | Regra pura | Mover para `packages/core` + testes Vitest |
| `lib/plans.ts` | Planos teste/essencial/pro/completo com módulos fixos | Virar `company_modules` + assinatura (F2) |
| `app/(app)/funil` (funil de clientes) | Existe tela; não está no PDF | **Decidir** (ver perguntas) |
| Onboarding (`Checklist`, `Tour`) | Existe checklist e tour | Reaproveitar; falta escolha de segmento e importação CSV |
| Faltam telas | Tela de venda rápida com pagamentos/cancelamento, estoque (movimentos, ajuste, mínimo), insumos/serviços, ficha do cliente com indicadores, importação CSV/XLSX, equipe/convite, admin `/admin`, fiado, troca de empresa | Perguntar antes de criar, seguindo o design existente |
| App móvel | **Não existe** | Construir no Expo (Sobrou fornece a base técnica, não as telas) |

Diferenças de modelo frente ao PDF: venda tem `status recebida/a-receber` (PDF: `confirmed/canceled` + `sale_payments`); sem cancelamento com estorno; estoque é um número no produto (PDF: `stock_movements` + `stock_levels`); compras já têm `dueDate` e `payment` (PDF coloca contas a pagar na F3); módulos têm ids em português de rota (PDF: `customers`, `products`, `stock`, `sales`, `customer_history`, `purchases`, `reports`, `dashboard`, `quotes`).

## 2. Projeto reaproveitado (Sobrou)

Expo 58 / RN 0.88 + Supabase + PowerSync (SQLite offline-first), app financeiro de MEI **de um usuário só** (`user_id`, sem empresa). Ids UUID no cliente, `deleted_at` para exclusão lógica, quantidade `double precision`, dinheiro em centavos `bigint`.

### 2.1 Serve como está ou com ajuste pequeno

| Item | Onde | Observação |
|---|---|---|
| Estrutura Supabase (`config.toml`, pasta `migrations`, `reverter`, `tests`) | `supabase/` | Manter o padrão; migrations novas do Evo |
| Convenções: centavos, `set_updated_at`, `app_config` | migration `esquema_inicial` | Reutilizar |
| Testes pgTAP e padrão de teste de RLS com 2 contas | `supabase/tests/rls_test.sql` | Adaptar para empresa A × B |
| Admin: `eh_admin()` (app_metadata.role + aal2), funções `admin_*`, telas com TOTP, `scripts/promover-admin.mjs` | migration `feedback_admin`, `src/app/admin` | Base do `/admin` (que no Evo é só web) |
| Exclusão de conta LGPD (`delete_my_account`, função `excluir-conta`) | migration + `supabase/functions/excluir-conta` | Adaptar para empresa + exportação |
| Edge Functions auxiliares (`_shared`: http, supabase) | `supabase/functions/_shared` | Reutilizar |
| Assinatura Asaas (`assinar`, `cancelar-assinatura`, `asaas-webhook`, tabelas `subscriptions`, `asaas_eventos`) | functions + migration `cobranca` | Reaproveitável para P-09 (F2) e talvez gateway da F3; **depende da decisão do gateway** |
| Sessão e auth (`src/data/sessao.tsx`, `supabase.ts`, telas entrar/cadastro) | `src/` | Adaptar para multi-empresa e SecureStore |
| Dinheiro, telefone, documento, CSV, período (`src/domain/money.ts`, `telefone.ts`, `documento.ts`, `csv.ts`, `periodo.ts`) | `src/domain` | Mover para `packages/core` com testes |
| CI (`.github/workflows/ci.yml`) | | Reescrever para lint+typecheck+Vitest+pgTAP |
| EAS (`eas.json`, `app.config.js`), expo-router, fontes, tema | raiz | Adaptar (nome, bundle id, tokens do Evo) |
| Fotos de produto (`src/data/fotos.ts`, bucket `fotos`) | | Reutilizar para `photo_url` |

### 2.2 Precisa adaptar bastante

| Item | Problema |
|---|---|
| `products`, `sales`, `sale_items`, `stock_movements` | Sem `company_id`, `created_by`, `kind`, `track_stock`, `sale_payments`, `stock_levels` por trigger, número sequencial por empresa |
| RLS `"dono"` por `user_id` | Trocar por `is_member(company_id)`, `has_role`, checagem de módulo ativo |
| `profiles` (segmento, MEI, onboarding) | Dados de empresa vão para `companies`; perfil de pessoa fica enxuto |
| Regras de venda no cliente (PowerSync escreve direto no SQLite) | PDF exige `create_sale`/`cancel_sale` atômicos por RPC no banco |
| Monorepo | Sobrou é pacote único npm; PDF pede Turborepo + pnpm (`apps/web`, `apps/mobile`, `packages/*`) |
| UI do app (`src/ui`, telas) | Visual e textos do Sobrou; app Evo deve seguir tokens e design do evo-frontend |

### 2.3 Remover (não se aplica ao Evo)

- `modules/notificacoes-financeiras` (captura de notificações/e-mail Pix), `modules/widget-sobrou`, `plugins/`, tabelas `movimentacoes_capturadas`, `movimentacoes_auditoria`, migrations 20261125–20261130, `supabase/reverter`, `automacoes/`, `src/app/gasto`, `devolucao`, `fechamento`, `salario`, `gastei`, `vendi`, `chegou`, `produto` (telas Sobrou)
- Finanças pessoais: `expenses`, `recurring_expenses`, `expense_categories`, `domain/salario.ts`, `limiteMei.ts`, `fechamento.ts`, `recorrentes.ts`
- WhatsApp resumos e webhooks (`whatsapp-resumos`, `whatsapp-webhook`, `whatsapp_envios`) — WhatsApp do Evo é só link `wa.me` até a F3
- Feedback in-app (`feedbacks*`) — **decidir** se vira suporte do Evo
- Vagas de fundador, `events`/métricas do Sobrou, `Caddyfile`, `Dockerfile`, `dist/`, releases e `sobrou-download`
- **PowerSync** (`connector.ts`, `schema.ts`, `sync-config`, `op-sqlite`) — conflita com o PDF (ver decisões)
- `CLAUDE.md` atual (guia AWS) — não se aplica; será substituído pelo prompt do Evo

## 3. O que falta criar

Turborepo + pnpm; `packages/core` (Zod, regras puras), `packages/data` (hooks TanStack Query), `packages/ui-tokens`, `packages/config`; tabelas `companies`, `company_members`, `company_modules`, `customers`, `categories`, `stock_levels`, `sale_payments`; funções `is_member`, `has_role`, `create_sale`, `cancel_sale`, ajuste de estoque; convite de funcionário; troca de empresa; importação CSV/XLSX; app Evo no Expo; Playwright e2e; `.env.example`; ADRs em `docs/decisoes/`.

## 4. Conflitos para decidir

Ver perguntas na sessão e registro em `docs/decisoes/` após resposta.
