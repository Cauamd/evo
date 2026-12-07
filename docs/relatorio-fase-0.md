# Relatório da Fase 0: Fundação

Data: 06/12/2026. Status: **T1 a T7 prontas; T8 (deploy e builds) aguardando o Supabase remoto.**

## O que foi entregue
| Tarefa | PR | Resultado |
|---|---|---|
| T1 Monorepo | #1 | Turborepo + pnpm, `apps/web`, `apps/mobile`, `packages/{core,data,ui-tokens,config}`, TypeScript strict |
| T2 CI | #2 | lint, typecheck, Vitest, build, pgTAP e Playwright em todo PR |
| T3 Supabase local | #3 | stack local sobe e `db reset` roda limpo |
| T4 Empresas, membros e módulos | #4 | tabelas, RLS, `is_member`, `has_role`, `module_enabled`, dependências, convites |
| T5 Auth | #5 | cadastro, login, recuperação de senha e sessão persistente na web e no app |
| T6 Empresa e convite | #6 | criar empresa, trocar de empresa, convidar funcionário por e-mail |
| T7 Menu por módulos | #7 | menu da web e do app vem de `company_modules` |

PRs empilhados: mesclar na ordem #1 a #7.

## Pronta quando
- **Duas empresas não veem dados uma da outra:** pgTAP (72 testes de isolamento, perfis owner/staff, módulo desligado, dependências) e Playwright "duas empresas não enxergam uma à outra".
- **Ligar e desligar módulo muda o menu nas duas pontas:** Playwright na web (`modulos.spec.ts`), teste manual automatizado no Expo web, e Vitest do catálogo.

## Como testar
Pré-requisitos: Node 24, pnpm, Supabase CLI e Docker (ou Podman).
1. `pnpm install`, `supabase start`, `supabase functions serve`.
2. Copie `.env.example` para `apps/web/.env.local` e `apps/mobile/.env.local` com os valores de `supabase status`.
3. Web: `pnpm --filter @evo/web dev`. Cadastre, crie a empresa, vá em Configurações. Ligue "Funil de clientes" em Módulos e veja o menu. Convide um e-mail em Equipe e leia o e-mail no Mailpit (`http://127.0.0.1:54324`).
4. App: `pnpm --filter @evo/mobile start` (`w` para web, ou Expo Go/dev build). Mesmo fluxo: cadastro, empresa, menu, Módulos, Equipe.
5. Testes: `pnpm lint && pnpm typecheck && pnpm test`, `supabase test db`, `pnpm --filter @evo/web test:e2e`.

## Pendente
- **T8:** projeto Vercel com preview por PR e build de desenvolvimento na EAS. Dependem do projeto Supabase remoto (sa-east-1) e da sua conta Expo (`eas init`).
- Configuração do Supabase remoto (ADR 0006): Site URL, Redirect URLs (`https://<domínio>/**`, `https://*.vercel.app/**`, `evo://**`), confirmação de e-mail ligada, senha mínima 8.
- Confirmar as dependências da ADR 0005 (compras→produtos, orçamentos→clientes e produtos, funil→clientes).
- Telas dos módulos ainda são as do evo-frontend com dados locais; ficam atrás de "em breve" até a Fase 1 trocá-las por dados reais.
- Removidos nesta fase: plano de demonstração e bloqueio por plano (assinatura é F2).
- Tour de boas-vindas só abre no Dashboard; contas novas começam em Vendas.

## Riscos
- App só testado no Expo web; deep link de recuperação de senha e convite (`evo://`) não testados em aparelho.
- SMTP padrão do Supabase tem limite baixo: configurar provedor próprio antes de abrir para clientes.
- CLI do Supabase rodou com Podman localmente (rótulo SELinux em `supabase/functions`); no CI roda com Docker normal.
- RLS é a regra mais crítica: os testes de isolamento rodam em todo PR.

## Antes da Fase 1
Mostrar o diagrama do modelo da Fase 1 antes de aplicar qualquer migration dela.
