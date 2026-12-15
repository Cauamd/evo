# Plano: migrar o Supabase do Evo para São Paulo (sa-east-1)

Decisão do dono em 13/12/2026 (P4 = A, `docs/plano-correcoes-teste-app.md`): migrar **antes de ter clientes**.

**Situação hoje:**
- Projeto `EVO` (ref `orxyyorkdbmnlygpcjqa`), região `ca-central-1` (Canadá), Postgres 17, criado em 06/12/2026.
- O CLAUDE.md e o ADR 0001 pedem `sa-east-1`.
- O Supabase não muda a região de um projeto existente. É preciso **criar um projeto novo em São Paulo e levar tudo para ele**.

Este documento só planeja. Nada aqui foi executado. Cada passo que mexe em produção espera o "pode" do dono.

## Por que agora
- Sem clientes, dá para fazer em uma janela curta e sem aviso a ninguém. Os dados atuais são da demo e do teste (QA).
- Menos latência para quem está no Brasil (≈ 20–40 ms em vez de ≈ 130 ms por ida e volta), o que pesa em cada tela e em cada venda.
- Os dados ficam no Brasil, o que simplifica a conversa de LGPD com clientes.
- Custo: o plano do Supabase é por organização, não por região. Confira na tela de preços se a região muda o valor do compute antes de criar.

## O que precisa ir para o projeto novo
| Item | Onde está | Como leva |
|---|---|---|
| Esquema, funções, RLS, triggers, `pg_cron` | `supabase/migrations` | `supabase db push` no projeto novo (as migrations recriam tudo, inclusive o job `evo-purge-companies`) |
| Tipos gerados | `packages/core/src/database.types.ts` | não mudam (mesmo esquema) |
| Dados (empresas, produtos, vendas…) | banco atual | decidir no passo 2: **recomendo começar limpo** e rodar o seed da demo (`supabase/seed.sql`); se o dono quiser manter, `pg_dump --data-only` do esquema `public` + `auth` |
| Usuários (Auth) | `auth.users` | começando limpo: cada pessoa cria a conta de novo. Mantendo: vai no dump de `auth` (as senhas continuam valendo, mas as sessões abertas caem) |
| Arquivos | Storage: `product-photos`, `company-logos` | buckets são criados pelas migrations; os arquivos, se mantidos, vão por script (`supabase storage cp` ou API) |
| Edge Function | `supabase/functions/invite-staff` | `supabase functions deploy invite-staff` no projeto novo |
| Segredos | Vault `quote_decide_key`; secrets das Edge Functions (`SUPABASE_SERVICE_ROLE_KEY` é automático) | recriar no projeto novo com os mesmos valores (ou gerar novos e trocar na Vercel) |
| Configuração do Auth | painel: Site URL, Redirect URLs, e-mails (modelos em pt-BR), SMTP, provedores | copiar tela a tela do projeto atual |
| Chaves e URL | Vercel (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `QUOTE_DECIDE_KEY`), EAS (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`), GitHub Actions (se usar o projeto remoto) | trocar os valores |
| App instalado | build EAS com a URL antiga embutida | novo build (ou EAS Update) com a URL nova; o build antigo para de funcionar quando o projeto velho for pausado |

## Passo a passo
1. **Preparar (sem efeito em produção)**
   - Listar no painel atual: configurações do Auth, modelos de e-mail, SMTP, segredos do Vault e das Edge Functions, plano e add-ons.
   - Anotar os números do banco: usuários, empresas, arquivos e tamanho.
   - Conferir que `main` está com todas as migrations aplicadas (`supabase migration list`).
2. **Decidir os dados**, com o dono:
   - **A (recomendado): começar limpo.** Hoje só há demo e QA. O seed recria a demo, e os testadores criam a conta de novo.
   - **B: levar tudo.** Fazer `pg_dump` de `auth` e `public` e copiar os arquivos do Storage; leva mais tempo e precisa de uma janela sem uso.
3. **Criar o projeto `EVO` em `sa-east-1`** (o dono cria no painel, ou autoriza pelo conector). Mesma organização e mesmo plano.
4. **Subir o esquema**:
   - `supabase link --project-ref <novo>` e `supabase db push`.
   - Rodar os testes de banco contra o projeto novo numa branch de preview, ou conferir as políticas pelo painel.
5. **Recriar fora das migrations:**
   - Vault `quote_decide_key`;
   - deploy da `invite-staff` e dos segredos dela;
   - configurações do Auth (Site URL, Redirects, e-mails, SMTP);
   - se for a opção B, restaurar o dump e os arquivos.
6. **Trocar as chaves:**
   - Vercel: produção e preview;
   - EAS: `production` e `preview`;
   - GitHub Actions, se aplicável;
   - `.env.local` de quem desenvolve.
7. **Publicar:**
   - redeploy da web;
   - novo build do app (ou EAS Update, se a URL vier de variável lida em tempo de execução);
   - testar o fluxo principal: entrar, cadastrar produto, vender, ver o estoque baixar e a venda no histórico, além de convite e orçamento público.
8. **Desligar o antigo:**
   - deixar o projeto do Canadá pausado por 7 dias (rollback = voltar as chaves);
   - depois, exportar um backup e excluir.
9. **Documentação:**
   - registrar a troca em `docs/decisoes/` (ADR "Supabase em São Paulo");
   - conferir que o CLAUDE.md e o ADR 0001 já dizem `sa-east-1` (não muda nada).

## Riscos
- **App instalado com a URL antiga:** quem não atualizar fica sem acesso depois do passo 8. Com poucos testadores, avisar pelo WhatsApp e mandar o link do build novo.
- **Configuração esquecida no painel** (e-mail, redirect): o login por link ou a recuperação de senha quebram. A lista do passo 1 é a defesa.
- **`pg_cron` e Vault:** dependem de extensões ligadas no projeto novo. As migrations já fazem `create extension`; confira no painel.

## O que preciso do dono
- **"Pode" para começar e a escolha A ou B do passo 2.**
- **Quem cria o projeto novo:** o dono, ou eu pelo conector com autorização.
- **Acesso à Vercel e à EAS** para trocar as chaves, ou que o dono troque.
