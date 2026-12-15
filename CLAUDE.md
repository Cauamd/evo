# Evo ERP — instruções para o Claude Code

ERP modular em SaaS para MEIs e pequenas e médias empresas brasileiras. Web e app móvel compartilham backend, dados e regras de negócio. Promessa: registrar uma vez e a informação aparece em todo lugar (a venda baixa o estoque e entra no histórico do cliente).

Fonte da verdade (leia antes de decidir qualquer coisa de produto):
- `docs/prompt-evo.txt` (e o PDF): prompt completo, regras de negócio, modelo de dados, fases.
- `docs/requisitos.txt` e `docs/lista-de-funcoes.txt`: requisitos com IDs (VEN-01, EST-02...).
- `docs/inventario.md`: o que veio do Sobrou e do evo-frontend e o que foi descartado.
- `docs/plano-fase-N.md`: plano da fase atual. `docs/decisoes/`: decisões (ADRs).

## Regras de trabalho
1. Planeje antes de codar: plano da fase em `docs/plano-fase-N.md`, espere aprovação do dono do produto.
2. Uma tarefa por vez: termine, teste e faça commit antes da próxima. Um branch por tarefa, commits pequenos em Conventional Commits (`feat(vendas): ...`), CI verde para concluir PR.
3. Em dúvida de produto, regra, tela, prioridade ou conflito entre o reaproveitado e o PDF: pare e entreviste (perguntas curtas, até 3 por vez, com opções A/B/C, recomendação e impacto). Não adivinhe, não invente regra de negócio, preço, texto jurídico ou integração.
4. Não saia do escopo: nada de funções, bibliotecas ou serviços pagos fora do PDF sem perguntar. Não construa funções de fases futuras, mas deixe banco e código prontos para recebê-las.
5. Web e app andam juntos: função pronta funciona nas duas pontas (exceto `/admin`, só web, e as telas de ajuste do Deluxe: Conciliação, editor do site, editor da marca e Implantação, que no app mostram "Abra no computador"; ADR 0029).
6. Registre decisões técnicas relevantes em `docs/decisoes/`. Proponha alterações neste arquivo quando uma decisão mudar algo aqui.
7. Relatório no fim de cada fase: o que foi entregue, como testar passo a passo (web e app), pendências e riscos.

## Stack
Turborepo + pnpm, TypeScript strict (sem `any`), Next.js App Router + React (web, Vercel), Expo + Expo Router (app, EAS), Tailwind (web) e NativeWind (app) com tokens comuns em `packages/ui-tokens`, Supabase (Postgres, Auth, Storage, Edge Functions) com RLS, TanStack Query + supabase-js, React Hook Form + Zod (schemas em `packages/core`), Vitest, Playwright, pgTAP, GitHub Actions. Região do Supabase: São Paulo (sa-east-1).

Estrutura: `apps/web` (sistema e `/admin`), `apps/mobile`, `packages/core` (tipos, Zod, regra pura, BRL e datas), `packages/data` (cliente Supabase e hooks por módulo), `packages/ui-tokens`, `packages/config`, `supabase/{migrations,functions,tests,seed.sql}`, `docs/`.
Cada módulo: `packages/data/src/<modulo>/` e `apps/*/…/<modulo>/`.

## Multi-empresa, permissões e segurança (regra mais importante)
- Toda tabela de negócio tem `company_id` não nulo com índice. RLS ligado em todas, sem exceção; política padrão: só membros da empresa (`company_members`). Funções SQL `is_member(company_id)`, `has_role(company_id, role)` e checagem de módulo ativo reutilizadas nas políticas.
- `service_role` nunca vai para o cliente (web ou app); só Edge Functions e o painel `/admin` no servidor. Chave de gateway da empresa (Asaas) também: guardada cifrada, lida só por Edge Function; a tela mostra só os 4 últimos caracteres (ADR 0027).
- Perfis: dono (tudo), funcionário com perfil Gerente, Vendedor, Caixa, Estoquista ou Personalizado e permissões por tela, por pessoa (ADR 0030) (padrão: vende, cadastra clientes, consulta produtos e estoque; sem custo/margem, sem cancelar venda nem ajustar estoque, sem dar desconto nem mudar preço (permissão "Dar desconto e mudar preço", ADR 0024), configurável pelo dono), admin Evo (`/admin`, acesso registrado em log).
- Módulos em `company_modules`: `customers`, `products`, `stock`, `sales`, `customer_history`, `purchases`, `reports`, `dashboard`, `quotes`, `cash` (exige `sales`), `payroll` (equipe e folha; comissão exige `sales`) (mais `funnel`, ver ADR 0003). Menu, rotas, telas e cards só para módulos ativos; RLS e funções SQL também checam. Desativar esconde, não apaga. Dependências: Vendas e Estoque exigem Produtos; Histórico exige Clientes e Vendas; Resumo e Dashboard exigem Vendas.
- Validação com Zod no cliente e de novo no servidor. Senhas só pelo Supabase Auth. Log de auditoria para ações sensíveis. LGPD: exportação e exclusão de conta.
- Exclusão de empresa: o dono agenda para 30 dias (somente leitura até lá, pode desistir); a exclusão da conta é imediata e recusada a quem é dono de empresa não agendada (ADR 0025).
- Limites de plano e módulo valem no banco (erro 53400). Teste grátis só na 1ª empresa; até 5 empresas por pessoa; 10 convites/hora por empresa; mesmo e-mail a cada 10 min (ADR 0022).

## Banco
- Convenções: `uuid` gerado no banco, `created_at`, `updated_at`, `created_by`; dinheiro em centavos (`bigint`), nunca `float`; quantidades em `numeric(14,3)`; tabelas e colunas em inglês snake_case, textos de interface em português; nada é apagado se tiver movimento (`active = false`).
- Toda mudança é migration nova em `supabase/migrations`; nunca edite migration aplicada. Tabela nova nasce com RLS, políticas e índice em `company_id` na mesma migration. `security definer` só quando necessário, com checagem explícita de empresa e perfil dentro da função.
- Tipos gerados com `supabase gen types` e importados por `packages/core`; nunca escreva tipos de tabela à mão.
- Regras que mexem em estoque e dinheiro ficam no banco (RPC): `create_sale` atômica, `cancel_sale` com estorno, ajuste de estoque com motivo, compra com entrada e atualização de custo. Saldo = soma de `stock_movements`. Número da venda sequencial por empresa.
- Tarefas agendadas usam `pg_cron` chamando funções SQL (ex.: `purge_scheduled_companies`), sem Edge Function, quando não precisam de rede.

## Interface
Português do Brasil; moeda `R$ 1.234,56`, datas `dd/mm/aaaa`, fuso America/Sao_Paulo; máscaras CPF/CNPJ/telefone/CEP. Linguagem simples (nada de "SKU", "kardex", "tenant" na tela). Venda em até 3 toques. Mobile-first (web funciona em 360 px; no app, alvos de toque de 44 px). Sempre estados de carregamento, vazio útil e erro em português. Confirmação só no que não volta (cancelar venda, ajustar estoque). Acessibilidade WCAG AA. As telas do evo-frontend são a referência de design: não redesenhe, não troque a biblioteca de componentes, conecte aos dados reais. Só crie tela nova perguntando antes e seguindo o mesmo design. No app, venda em andamento sem conexão fica local e é reenviada com id gerado no cliente (idempotência).

## Código e qualidade
TypeScript strict, ESLint e Prettier compartilhados; zero erros de lint e typecheck para concluir tarefa. Regra de negócio pura em `packages/core` (sem React nem Supabase). Componentes visuais pequenos, dados vêm de hooks de `packages/data`. Variáveis de ambiente em `.env.example`; nenhum segredo no repositório.
Testes mínimos por fase: Vitest em `packages/core`; testes de RLS (empresa A não lê nem altera dados da B, em todas as tabelas); pgTAP das funções críticas; Playwright do fluxo principal (login, cadastrar produto, vender, ver estoque baixar, ver venda no histórico do cliente).
Definição de pronto de cada função: funciona na web e no app em celular pequeno; respeita perfil, módulo ativo e isolamento (com teste); tem carregamento, vazio e erro em português; lint, typecheck e testes passam no CI; documentada no relatório da fase.

## Fases
0 Fundação → 1 MVP (produtos, estoque, clientes, vendas, histórico, onboarding e importação, `/admin`, seed da demo) → 2 Gestão (fornecedores e compras, "o que repor", fiado, variações e ficha técnica, resumo e dashboard, tags/anotações/duplicidade, auditoria, notificações, exportação, assinatura e teste) → 3 Vender mais (orçamentos com link público, pagamento por gateway, WhatsApp, caixa, pedido de compra, inventário, código de barras, lembretes, lucro bruto; no app: orçamento criado no app, configurações, auditoria e importação no app). Detalhes e novo design da Fase 3 em `docs/plano-fase-3.md`; referências de design: `referencia/evo-sistema` (web) e `referencia/evo-app` (celular, refeito em Expo). → 4 Deluxe (permissões por funcionário, meu painel, unidades, DRE e fluxo de caixa, conciliação OFX/CSV, cobranças com Asaas na conta do cliente, lembretes com `wa.me`, marca própria, meu site, backup e histórico, suporte e implantação pelo `/admin`), plano em `docs/plano-fase-4.md`, referência `referencia/evo-sistema` no commit 30ecbef. Uma fase por vez; cada fase termina com parada para revisão.

## Decisões já tomadas
Ver `docs/decisoes/` (base do projeto, remoção do PowerSync, funil como módulo extra, regras de hooks como aviso na web). Domínio: subdomínio do app, separado da landing. WhatsApp: link `wa.me` (também nos lembretes de cobrança, ADR 0028). Cobrança: conta Asaas do próprio cliente, o Evo não recebe dinheiro (ADR 0027, substitui a 0019). Nota fiscal fora do escopo. Privacidade e Termos: textos fornecidos pelo dono do produto.
