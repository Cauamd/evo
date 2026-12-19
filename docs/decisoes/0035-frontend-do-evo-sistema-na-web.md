# 0035 — Telas do evo-sistema na web, ligadas ao backend real

Data: 19/12/2026

## Contexto
O repositório `evo-sistema` (só frontend, dados simulados no navegador) avançou em relação ao que já tinha sido portado. O visual e os fluxos novos vieram para `apps/web`; o backend daqui continua sendo a fonte da verdade.

## Decisão
- **Meu site** virou um formulário curto (empresa e nível da página) que abre o WhatsApp com as respostas. O editor e as mensagens antigas continuam só para quem já tinha página, em `/site?aba=...`.
- **Login** tem duas portas (dono e funcionário), mas a conta é a mesma: o funcionário entra com o e-mail do convite. Não existe usuário e senha criados pelo dono.
- **Simulações não vieram**: "Simular pagamento", Pix da equipe, conta de demonstração, troca livre de plano e restaurar exemplo. A ativação de plano segue confirmada no `/admin`.
- **Lucro %** segue o ADR 0026 (margem sobre a venda) em todas as telas da web. A origem dividia pelo custo.
- **Excluir** continua sendo cancelar ou inativar quando já existe movimento. Baixa, perda e ajuste de estoque pedem confirmação.

## Backend novo (só acréscimo, leitura)
`20261220000000_detalhe_relatorios`, `20261220000100_vendas_por_vendedor`, `20261220000200_detalhe_unidades` e `20261220000300_lucro_por_cliente`, cada uma com teste pgTAP.

## Consequências
- As assinaturas das funções novas foram acrescentadas à mão em `packages/core/src/database.types.ts`, porque não havia Supabase local. Rodar `pnpm gen:types` quando houver.
- O app ainda não usa essas funções nem o novo Meu site.
