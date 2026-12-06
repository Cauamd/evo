# Plano da Fase 0: Fundação

Data: 06/12/2026. Status: **aguardando aprovação** (nada de código escrito ainda).

Pronta quando: dois usuários de empresas diferentes entram na web e no app e nenhum vê dados do outro (provado por teste); ligar e desligar um módulo muda o menu nas duas pontas.

## Princípios desta fase
- Uma tarefa por vez, com commit pequeno (Conventional Commits), um branch por tarefa e PR com CI verde.
- Copiar e adaptar o Sobrou e o evo-frontend; não reescrever o que já serve (ver `docs/inventario.md`).
- Migrations novas em `supabase/migrations`; nunca editar migration aplicada.
- Nada de função das Fases 1 a 3.

## Tarefas

### T1. Repositório e monorepo
- Criar o repo git em `Evo/` (copiando o Sobrou sem `node_modules`, `dist`, `.git`, `*.apk`) e já remover o que o inventário marca como descartável (captura de notificações, widget, finanças pessoais, PowerSync, WhatsApp do Sobrou, Caddy/Docker, migrations e testes do Sobrou).
- Estrutura do PDF: `apps/web`, `apps/mobile`, `packages/{core,data,ui-tokens,config}`, `supabase/`, `docs/`, `CLAUDE.md` (o prompt do Evo, no lugar do guia AWS).
- Turborepo + pnpm, TypeScript strict sem `any`, ESLint e Prettier compartilhados em `packages/config`.
- `apps/web` recebe o `evo-frontend` (telas e componentes sem mexer no design); `apps/mobile` recebe o shell Expo do Sobrou (expo-router, EAS, sessão), sem as telas do Sobrou.
- `.env.example` documentado, sem segredos.
- Teste: `pnpm lint`, `pnpm typecheck` e `pnpm build` passam do zero.

### T2. CI no GitHub Actions
- Workflow com lint, typecheck, Vitest e pgTAP (Supabase local) em todo PR.
- Teste: PR de teste fica verde.

### T3. Supabase local e remoto
- `supabase init` já herdado do Sobrou (`config.toml` ajustado para o Evo); stack local sobe com a CLI.
- Projeto remoto novo em sa-east-1: criado por você (preciso do `project-ref`, URL e chave publishable; o `service_role` nunca vai pro repo nem pro cliente).
- Teste: `supabase start` e `supabase db reset` rodam limpos.

### T4. Banco: empresas, membros e módulos
- Migration com `companies`, `company_members` (owner/staff), `company_modules`, convenções do PDF (uuid, `created_at`, `updated_at`, `created_by`, índice em `company_id`).
- Funções `is_member(company_id)`, `has_role(company_id, role)` e `module_enabled(company_id, key)`; RLS em todas as tabelas.
- Funções SQL: criar empresa (primeiro acesso, vira owner), trocar de empresa (estado no cliente), ativar/desativar módulo respeitando dependências (Vendas e Estoque exigem Produtos; Histórico exige Clientes e Vendas; Resumo e Dashboard exigem Vendas). Desativar preserva dados.
- Tabela de convites (`company_invites`) e função de aceite.
- Testes pgTAP: isolamento entre empresa A e B em todas as tabelas, perfis owner e staff, módulo desativado, dependências.
- Diagrama final do modelo da Fase 1 mostrado a você antes de aplicar as migrations da Fase 1 (não faz parte desta fase).

### T5. Auth na web e no app
- Cadastro, login, recuperação de senha e sessão persistente (SecureStore no Expo) com Supabase Auth.
- Schemas Zod compartilhados em `packages/core`; formulários com React Hook Form.
- Teste: Vitest dos schemas; Playwright do cadastro e login na web.

### T6. Empresa, troca de empresa e convite
- Tela de criação da empresa no primeiro acesso, seletor de empresa na web e no app, convite de funcionário por e-mail (Edge Function usando `service_role` só no servidor; validação Zod de novo no servidor).
- Teste: dois usuários em empresas diferentes; staff convidado entra só na empresa que o convidou.

### T7. Layout base e menu por módulos
- Web: sidebar e topbar do evo-frontend lendo `company_modules` (hook em `packages/data`), com estados de carregamento, vazio e erro em português. Telas dos módulos ainda mostram o placeholder do evo-frontend ou "em breve", sem dados de demo.
- App: navegação (abas/menu) montada dos mesmos módulos, tokens de `packages/ui-tokens` (NativeWind), alvos de toque de 44 px.
- Teste: ligar e desligar módulo muda o menu nas duas pontas.

### T8. Deploy e builds
- Web: projeto novo na Vercel com preview por PR.
- App: build de desenvolvimento pela EAS (Android; iOS depende de conta Apple).
- Teste: preview abre, build instala e loga.

## Pontos que dependem de você
1. Nome e visibilidade do repo no GitHub (sugestão: `enzoITs/evo`, privado).
2. Criar o projeto Supabase remoto em sa-east-1 e me passar `project-ref`, URL e chave publishable (ou autorizar o MCP do Supabase a criar).
3. Vercel e EAS: criar os projetos novos (não reaproveitar os do Sobrou); preciso do nome do app e do bundle id/package (sugestão: `com.evo.app`).
4. E-mail de convite e de recuperação de senha: o SMTP padrão do Supabase tem limite baixo. Usar o padrão no começo ou já configurar um provedor (Resend, por exemplo)? Sugestão: padrão agora, provedor antes de abrir para clientes.
5. iOS entra já na Fase 0 (exige conta Apple Developer) ou só Android agora? Sugestão: só Android agora.

## Riscos
- Mover o Sobrou (npm) para pnpm + Turborepo pode quebrar dependências nativas do Expo; o app será validado com build EAS ao fim de T1 ou T7.
- RLS é a regra mais crítica: testes de isolamento rodam em todo PR.

## Relatório
Ao fim, entrego o relatório da fase: o que foi feito, como testar passo a passo na web e no app, o que ficou pendente e os riscos.
