# Relatório: correções da vistoria, melhorias e o que faltava

Plano: `docs/plano-correcoes.md` (decisões da entrevista de 12/12/2026). Cada tarefa é uma branch própria, com commits em Conventional Commits. **Nada foi mesclado e nenhuma migration foi aplicada em produção.**

## Como ler este relatório
- **Feito e verificado aqui:** `pnpm lint`, `pnpm typecheck`, `pnpm test` (Vitest do `packages/core`) e, quando o app mudou, `expo export --platform android`.
- **Banco e e2e (rodados em 12/12/2026, depois do relatório inicial):** montei uma branch local descartável `teste/integracao` (não publicada) com as 18 branches mescladas e rodei tudo com Docker + Supabase local, igual ao CI. Resultado: `supabase db reset` aplica as 9 migrations novas sem erro; **pgTAP 30 arquivos / 591 asserções, todas passando**; **Playwright 34 testes passando**; `pnpm lint`, `typecheck`, `test` (131 testes do core), build da web e `expo export --platform android` passando. Isso achou 2 falhas reais, já corrigidas na T1: `resumo_dashboard_test` e `relacionamento_test` criavam vendas com data antiga e a regra nova de 7 dias as jogava para hoje (agora os testes voltam a data como superusuário). Também achei que o `database.types.ts` não tinha a tabela `invite_sends` (T4); regerar com `pnpm gen:types` depois do merge resolve.
- **Ainda só o CI prova:** cada branch **isolada** (a integração foi testada toda junta, não branch a branch), e a ordem real de merge.
- **Não rodei o app num aparelho Android.** O roteiro `docs/teste-app.md` (seções V13 a V18 novas) é o que vale para isso.

## O que foi entregue

| Tarefa | Branch | O que mudou |
|---|---|---|
| T1 | `fix/venda-offline-segura` | `create_sale` idempotente (reenvio com o mesmo id não duplica), venda de até 7 dias atrás aceita (mais antiga vira "hoje" com observação), fila do app em série. Migration `20261212000100`. |
| T2 | `fix/caixa-fiado` | Caixa: fiado fora do dinheiro esperado e recebimento de fiado entra no caixa. Regra em `packages/core/src/cash.ts`, telas web e app. Migration `…000200`. |
| T3 | `fix/limites-e-planos-no-banco` | Limites de plano e módulo fora do plano valem **no banco** (erro `53400`; módulo fora do plano lê mas não escreve). Mensagens em `errors.ts` e janelas de limite. Migration `…000300`. |
| T4 | `fix/abusos-de-conta` | Teste grátis só na 1ª empresa, até 5 empresas por pessoa, 10 convites por hora por empresa, mesmo e-mail no máximo a cada 10 min. ADR 0022. Migration `…000400`. |
| T5 | `fix/seguranca-links-e-assinatura` | Cabeçalhos de segurança, `price_cents`/`notes` da assinatura só pelo dono, endereços de retorno do Auth sem curinga, `decide_quote` com chave (`QUOTE_DECIDE_KEY`). ADR 0023. Migration `…000500`. |
| T6 | `fix/web-plano-real-e-limpeza` | Topbar e UpgradeCard leem a assinatura real, código morto do protótipo removido, avisos de lint da web de 22 para 16. |
| T7 | `fix/miudezas-banco-e-app` | Aniversário na virada do ano, pgTAP de isolamento (`cash_sessions`, `quote_items`), `no-explicit-any` no app, variante `development` com pacote próprio, variáveis da EAS documentadas. Migration `…000600`. |
| T8 | `feat/permissao-desconto` | Permissão "Dar desconto e mudar preço" (desligada por padrão) valendo no banco, na web e no app. ADR 0024. Migration `…000700`. |
| T9 | `feat/lgpd-exclusao` | Exclusão da empresa em 30 dias (somente leitura até lá, dá para desistir) e exclusão da conta. ADR 0025. Migration `…000800`. Web: Configurações e faixa de aviso; `/admin` mostra a data. |
| T10 | `feat/termos-privacidade` | `/termos` e `/privacidade` (com "Texto em revisão"), links no cadastro web e app, `terms_accepted_at` no cadastro. |
| T11 | `feat/historico-cliente-precos-fornecedor` | HIS-05 (orçamentos e fiados em aberto na ficha do cliente) e COM-04 (preço por fornecedor na ficha do produto, RPC `product_supplier_prices`). Migration `…000900`. |
| T12a | `feat/app-orcamento-criar` | Criar e editar orçamento no app. |
| T12b | `feat/app-perfil-negocio` | Tela `/bem-vindo` no app e cartão no Início para o dono. |
| T12c | `feat/app-configuracoes` | Configurações no app: empresa, regras e permissões, assinatura, exportar dados, excluir empresa e conta. |
| T12d | `feat/app-auditoria` | Registro de alterações (só consulta, só dono). |
| T12e | `feat/app-importar` | Importar CSV de produtos e clientes (`expo-document-picker` e `papaparse`). |
| T13 | `feat/perfil-widgets-vocabulario` | Vocabulário cliente/paciente/aluno e produto/serviço nos menus, abas e títulos; atalhos "Para o seu momento" (só com `dashboard-completo`). |

## Desvios do plano (decididos por mim, sem perguntar)
1. **T9 sem Edge Functions e sem Vault.** O apagamento diário roda direto no banco: `purge_scheduled_companies()` agendada pelo `pg_cron` (`0 6 * * *`, com guarda caso a extensão não exista). A conta se apaga por RPC (`delete_my_account`). Fica **sem** a limpeza das pastas da empresa em `product-photos` e `company-logos`: as fotos e logos de empresa excluída ficam órfãs no Storage. Precisa de decisão: uma Edge Function de limpeza depois, ou aceitar.
2. **T9 sem conferir a senha no cliente** antes de excluir. A confirmação é digitar `EXCLUIR` (ou `EXCLUIR MINHA CONTA`).
3. **T12e só CSV no app.** A leitura de `.xlsx` não foi validada no Hermes; o app recusa `.xlsx` com a instrução de salvar como CSV. A web continua lendo `.xlsx`.
4. **Playwright:** não acrescentei os casos novos do plano (funcionário sem permissão, convite no limite, exclusão marcada, termos). Só Vitest e pgTAP.
5. **Tabela de 16 achados** em `docs/plano-correcoes.md`: a lista original da vistoria não estava no repositório, então a tabela foi montada por mim a partir do texto do plano. Confira se bate com a sua vistoria.
6. **Tipos do banco:** `packages/core/src/database.types.ts` foi editado à mão em T9 e T11 (colunas e funções novas). Rode `supabase gen types` e substitua; a regra do projeto é nunca escrever tipo de tabela à mão.

## Não feito (precisa de você)
- **T14 Mercado Pago e T15 Resend:** exigem conta e credenciais (o plano já os deixava por último). Ficam para quando você tiver a conta do Mercado Pago e a chave do Resend com domínio verificado.
- **PRs:** `gh` não está autenticado. Rode `gh auth login` e eu abro um PR por branch (o do app, `feat/app-v12-acabamento` para `main`, usa o corpo de `docs/relatorio-app-visual.md`).

## Como testar
- **Web:** `pnpm dev` em `apps/web`. Entre como dono e como funcionário e confira: desconto e preço travados sem a permissão (Vendas e Orçamentos); Configurações, Excluir empresa e Desistir; `/termos` e `/privacidade`; ficha do cliente com "Orçamentos e pendências"; ficha do produto com "Preço por fornecedor"; menu dizendo Pacientes/Serviços depois de mudar o perfil.
- **App:** `docs/teste-app.md`, seções V13 a V18, num Android real. Antes, crie as variáveis `EXPO_PUBLIC_*` na EAS (seção "Antes de gerar os builds").
- **Banco:** abrir os PRs e ver o job "Banco" do CI verde.

## Antes de mesclar (nesta ordem sugerida)
1. PR do app (`feat/app-v12-acabamento` para `main`).
2. `fix/*` e `feat/*` do plano. **Conflitos esperados:** `docs/teste-app.md` (cada branch acrescenta uma seção no fim), `packages/data/src/settings.tsx` e `packages/core/src/database.types.ts` (T8, T9, T11, T13). São conflitos de "ambos acrescentaram"; resolvem mantendo os dois lados. `feat/app-configuracoes` já contém T8 e T9 (nasceu de `feat/lgpd-exclusao` com `feat/permissao-desconto` mesclada); `feat/app-orcamento-criar` contém T8.
3. **Migrations em produção** só depois de cada merge e com aviso a você. A ordem dos timestamps (`20261212000100` a `…000900`) já é a ordem de aplicação.

## Passos manuais do dono
- Conferir no painel do Supabase de produção os **endereços de retorno** do Auth (T5): sem `https://*.vercel.app/**`, só o padrão do projeto e o domínio real.
- Criar `QUOTE_DECIDE_KEY` na Vercel e o segredo `quote_decide_key` no Vault do Supabase, **com o mesmo valor** (T5).
- Mandar os textos finais de Termos e Privacidade (hoje há só o aviso "Texto em revisão" e o contato).
- Criar as variáveis da EAS em `preview` e `production`.
- Confirmar que o `pg_cron` está habilitado no projeto (T9). Sem ele a exclusão agenda, mas ninguém apaga no dia.
- Um Android real para o roteiro.

## Riscos
- **SQL**: rodado só na integração local (ver topo), não em cada branch isolada. Os pontos mais delicados: os `DO $$` que reescrevem funções por `replace` (T3, T4, T8, T9; cada um confere que a âncora aparece uma vez e falha alto se a função tiver mudado) e a `purge_scheduled_companies` (ordem de apagamento por causa das chaves `restrict`).
- `purge_scheduled_companies` **apaga dados de verdade**. Antes de ligar em produção, testar num projeto de branch do Supabase com uma empresa de teste.
- A exceção do `set_config('evo.preco_do_orcamento', …)` na conversão de orçamento é segura porque usuário autenticado não chama `set_config` pelo PostgREST (explicado na ADR 0024).
- Avisos de lint restantes: 16 `set-state-in-effect` na web (mantidos como aviso pela ADR 0004).

## Propostas de mudança no `CLAUDE.md` (não apliquei; aprove e eu aplico)
1. **Perfis:** a linha do funcionário já cita a permissão "Dar desconto e mudar preço" (ADR 0024); apliquei só essa na branch de T8. Se aprovar, manter.
2. **LGPD:** acrescentar em "Multi-empresa, permissões e segurança": "Exclusão de empresa: o dono agenda para 30 dias (somente leitura até lá, pode desistir); a exclusão da conta é imediata e recusada a quem é dono de empresa não agendada (ADR 0025)."
3. **Limites e abuso:** acrescentar: "Limites de plano e módulo valem no banco (erro 53400). Teste grátis só na 1ª empresa; até 5 empresas por pessoa; 10 convites/hora por empresa; mesmo e-mail a cada 10 min (ADR 0022)."
4. **Banco:** acrescentar: "Tarefas agendadas usam `pg_cron` chamando funções SQL (ex.: `purge_scheduled_companies`), sem Edge Function, quando não precisam de rede."
5. **Fases:** na linha da Fase 3, incluir "orçamento criado no app, configurações, auditoria e importação no app" como entregues.
