# Relatório da Fase 1: MVP

Data: 07/12/2026. Status: **T1 a T8 prontas na branch de integração `fase-1-2`.** As migrations ainda não foram aplicadas no Supabase remoto e a produção (`main`) não mudou. Isso acontece no fim da Fase 2, com aviso antes, como combinado.

## O que foi entregue
| Tarefa | PR | Resultado |
|---|---|---|
| T1 a T5 Banco | #9 | produtos, insumos e serviços, categorias, estoque por movimentos, clientes, vendas com pagamentos, `create_sale`, `cancel_sale`, `adjust_stock`, `customer_stats`; custo só para quem pode ver (ADR 0007) |
| T1 a T5 Web | #10 | Produtos, Estoque, Clientes e ficha, Vendas com venda rápida, Funil, Regras da empresa e Categorias, tudo com dados reais |
| T1 a T5 App | #11 | produtos, estoque, clientes e venda em 3 toques com fila offline (ADR 0008) |
| T6 Início guiado e importação | #12 | `/comecar` na web e no app, importação CSV/XLSX de produtos (com saldo) e clientes, dados da empresa com logo (ADR 0009) |
| T7 Painel admin | #13 | `/admin` com TOTP obrigatório, contas, ficha, módulos e registro de acesso (ADR 0010, `docs/admin.md`) |
| T8 Seed e e2e | #14 | `seed.sql` com a Loja Exemplo (camiseta, boné, caneca, ecobag); Playwright do fluxo principal |

Os PRs são mesclados em ordem na `fase-1-2`, sempre com CI verde.

## Telas novas
Criadas seguindo o design do evo-frontend, como você pediu.

**Web**
- Estoque (`/estoque`): saldo, entrada, ajuste com motivo, "está acabando" e histórico por item.
- Regras da empresa (card em Configurações): venda sem estoque (avisar ou bloquear) e permissões do funcionário.
- Categorias (card em Configurações).
- Dados da empresa (card em Configurações): nome, CPF/CNPJ, segmento, telefone, e-mail e logo.
- Começar (`/comecar`): início guiado do dono.
- Importar planilha (`/importar`): prévia por linha, motivo de cada problema e modelo CSV para baixar.
- Admin (`/admin`, `/admin/empresas/[id]`, `/admin/registro`).

**App** (o evo-frontend era só web, então todas estas são novas)
- Produtos (lista e cadastro), Estoque (lista e item com entrada e ajuste), Clientes (lista, cadastro e ficha), Vendas (lista, nova venda e detalhe com cancelamento) e Começar.

## Pronta quando
| Critério | Como foi verificado |
|---|---|
| Dono novo cria a conta e importa ou cadastra produtos | Playwright `onboarding.spec.ts`: conta nova, início guiado, importação CSV com uma linha ruim, `.xlsx` real |
| Faz uma venda pelo celular em até 3 toques | App no Expo web: tocar no produto, tocar na forma de pagamento, confirmar. Venda online e offline (fila sobe sozinha ao voltar a internet) |
| Vê o estoque baixar e a compra na ficha do cliente | Playwright `fluxo-principal.spec.ts` e `venda.spec.ts`; app no Expo web |
| Cancelar devolve o estoque | Playwright e pgTAP (`cancel_sale` com estorno) |
| Todos os testes passam | CI verde em todos os PRs |

## Testes
- **pgTAP:** 192 testes em 6 arquivos. Cobrem isolamento entre empresas em todas as tabelas novas, perfis, módulo desligado, venda atômica e idempotente, numeração, bloqueio sem saldo, estorno, ajuste com motivo, venda offline, importação e admin com 2FA.
- **Vitest (`@evo/core`):** 56 testes. Cobrem totais, desconto, acréscimo, troco, margem e a importação de planilha.
- **Playwright (web):** 18 testes. Cobrem login, empresa, módulos, venda, ficha, cancelamento, início guiado, importação e admin.
- **App:** roteiro automatizado no Expo web, que fica fora do CI. Cobre venda online, venda offline com sincronização, telas, cadastro rápido de cliente e o início guiado.

## Como testar
1. `supabase db reset` cria a Loja Exemplo. Entre com `demo@evo.local` e a senha `senha-boa-123` (só no ambiente local).
2. Web: `pnpm --filter @evo/web dev`. App: `pnpm --filter @evo/mobile start`.
3. Para o `/admin` local: promova um usuário como em `docs/admin.md` (no SQL do Studio local), saia, entre e cadastre o autenticador.
4. Testes: `pnpm lint && pnpm typecheck && pnpm test`, `supabase test db`, `pnpm --filter @evo/web test:e2e`.

## O que ficou de fora ou mudou
- **No app não há foto de produto, logo nem importação de planilha.** Escolher arquivo no celular é ruim de usar; o app indica fazer pela web.
- A fila offline cobre só vendas. Cadastrar produto ou cliente sem internet não funciona. Produtos e clientes já carregados aparecem offline.
- Dashboard, relatórios, compras e orçamentos continuam como "em breve" até a Fase 2.
- Não há recomendação de módulos por segmento: o PDF não define essa regra. O dono escolhe os módulos no início guiado.

## Pendente
- **No fim da Fase 2:**
  - aplicar as migrations no Supabase remoto (com aviso antes);
  - mesclar `fase-1-2` na `main`;
  - dizer qual e-mail vira admin do Evo em produção.
- **Antes de abrir para clientes:** SMTP próprio no Supabase. O padrão manda poucos e-mails por hora, e a confirmação de e-mail está desligada até lá.
- **Build de desenvolvimento na EAS (Fase 0, T8):** não verificado nesta fase.

## Riscos
- O app foi testado no Expo web, não em aparelho. A fila offline usa AsyncStorage e precisa de um teste num Android real antes do lançamento.
- O painel admin depende de o TOTP estar ligado no Supabase remoto. Ele vem ligado por padrão; vou conferir quando aplicar as migrations.
- A importação limita 2.000 linhas por envio. Planilhas maiores precisam ser divididas.
