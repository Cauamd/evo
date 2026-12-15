# Relatório da Fase 4 — Deluxe

Data: 2026-12-15. Plano em `docs/plano-fase-4.md`, referência `referencia/evo-sistema` (commit 30ecbef), decisões nas ADRs 0027 a 0034.

**Estado:** os PRs estão empilhados (cada um sobre o anterior). Nada da Fase 4 foi mesclado na `main`, e as migrations `20261214000000` a `20261214001100` **ainda não estão em produção**. Elas entram depois da mescla, com aviso antes.

## Entregue

| Tarefa | O que foi feito | PR |
| --- | --- | --- |
| T0 | Plano, ADRs 0027 a 0034 e referências | #86 |
| T1 | Base visual: tokens, Switch e menu em seções | #87 |
| T2a | Acesso por funcionário: perfis prontos (Gerente, Vendedor, Caixa, Estoquista, Personalizado), permissão por tela, bloquear e remover acesso | #88 |
| T2b | O banco confere a tela e a ação nas tabelas e nas funções, não só o menu | #89 |
| T3 | Meu painel do funcionário: metas, tarefas e o que vendeu | #90 |
| T4a | Unidades no banco: saldo por unidade, transferência e caixa por unidade (ADR 0033) | #91 |
| T4b | Unidades na tela: `/unidades`, seletor na barra do topo e no Início do app, filtros, venda com unidade | #92 |
| T5 | DRE e fluxo de caixa: despesas, saldo inicial, aviso de saldo negativo (no app, só consulta) | #93 |
| T6 | Conciliação de extrato OFX/CSV na web; no app, "Abra no computador" | #94 |
| T7 | Cobranças com Asaas na conta do cliente: conexão, Pix, boleto e cartão, webhook que dá baixa no fiado (ADR 0027) | #95 |
| T8 | Lembretes de cobrança: fila com `wa.me`, `pg_cron` e aviso no sino (ADR 0028) | #96 |
| T9 | Marca própria: cores com contraste AA, tema, fonte, recibo e orçamento com a marca (ADR 0034) | #97 |
| T10 | Meu site: modelos, conteúdo, prévia, publicar, página pública `/site/[apelido]`, contatos com limite | #98 |
| T11 | Backup e histórico: antes e depois por campo, voltar um campo, retenção, arquivo cifrado no navegador, cópia diária (ADR 0031) | #99 |
| T12 | Suporte e implantação: chamados com prazo em horas úteis, `/admin/suporte`, pedido de treinamento, passos que marcam sozinhos (ADR 0032) | #100 |
| T13 | Meu perfil (dados e troca de senha conferindo a atual), Configurações em abas (Geral, Cobrança, Segurança), tour e primeiros passos com o Deluxe; Meu perfil e atalhos no app | #101 |
| T14 | Teste de isolamento das 17 tabelas novas, E2E do Deluxe, este relatório e o roteiro do app (V20) | este PR |

## Como testar na web

Use uma conta nova: o teste grátis vale como Deluxe. Cada passo diz o que deve acontecer.

1. **Funcionário:** em Configurações → Equipe, convide alguém com o perfil Vendedor. Entre com essa pessoa: o menu não mostra custo, Financeiro nem Unidades, e abrir `/financeiro` direto mostra que não tem acesso.
2. **Meu painel:** como funcionário, abra `/meu-painel`. Aparecem a meta, as tarefas que o dono passou e as vendas do mês.
3. **Unidades:** em `/unidades`, crie "Loja do Centro". Troque a unidade no topo da tela, faça uma venda e veja o comparativo do mês. Transfira estoque entre as duas.
4. **DRE e fluxo:** em `/financeiro`, lance uma despesa (aluguel). O DRE do mês desconta a despesa e o fluxo avisa se o saldo for ficar negativo.
5. **Conciliação:** em `/conciliacao`, importe um extrato `.ofx`. As linhas que batem com vendas ou contas ficam como conferidas e as outras ficam pendentes para escolher.
6. **Cobranças:** em Configurações → Cobrança, conecte o Asaas. **Precisa da chave de teste (sandbox) do Asaas.** Depois crie um Pix para um cliente com fiado e simule o pagamento no painel do Asaas: o fiado tem baixa sozinho.
7. **Lembretes:** em Cobranças → Lembretes, ajuste as regras. A fila de hoje mostra os lembretes, e o botão abre o WhatsApp com a mensagem pronta e marca como enviado.
8. **Marca:** em `/perfil?aba=personalizacao`, troque o logo e a cor. O sistema, o recibo e o orçamento passam a usar a marca, e uma cor com pouco contraste é recusada.
9. **Meu site:** em `/site`, escolha um modelo, preencha e publique. Abra `/site/<apelido>` numa aba anônima e mande um contato: ele aparece em `/site` e no sino.
10. **Backup e histórico:** em Configurações → Segurança, baixe o backup com senha e confira o arquivo no "Conferir backup". Mude o preço de um produto e volte o campo pelo histórico.
11. **Suporte:** em `/suporte`, abra um chamado com um print. No `/admin/suporte` (conta da equipe Evo com 2 fatores), responda: o aviso chega no sino do cliente.
12. **Implantação:** em `/implantacao`, os passos já feitos aparecem marcados. Peça o treinamento num dia útil: ele aparece no `/admin/suporte`, na aba Treinamentos.
13. **Meu perfil:** em `/perfil`, troque o nome e a senha. Com a senha atual errada aparece "A senha atual não confere.", e depois a senha nova vale no login.

## Como testar no app

Roteiro passo a passo em `docs/teste-app.md`, seção **V20 Deluxe**. Resumo:
- **No app:** Cobranças e lembretes, DRE e fluxo (consulta), Meu painel, escolha da unidade, Meu site (link e contatos), Histórico (consulta), Suporte, Meu perfil e marca aplicada.
- **Só na web:** Conciliação, editor do site, editor da marca e Implantação. No app, essas telas mostram "Abra no computador" (ADR 0029).

## Testes automáticos

- **pgTAP:** um arquivo por tarefa (`acesso_funcionario`, `conferencia_por_tela`, `meu_painel`, `unidades`, `dre_fluxo`, `conciliacao`, `cobrancas`, `lembretes`, `marca`, `site`, `historico_backup`, `suporte`).
- **Isolamento:** `isolamento_fase4_test.sql` semeia a empresa B em cada tabela nova e confere que a dona da A não lê, não altera e não apaga nada da B, em todas as tabelas com `company_id`.
- **Vitest:** 233 testes em `packages/core`.
- **Playwright:** `deluxe.spec.ts` cobre a segunda unidade, a troca de senha com conferência e as abas de Configurações com um chamado de suporte.

## Pulado ou pendente

Precisa de algo do dono:
- **Chave de teste do Asaas:** o código da T7 está pronto, mas não foi testado com o Asaas de verdade. O E2E da cobrança e da baixa pelo webhook fica para quando a chave existir.
- **Resend:** a resposta do suporte chega só no sino, não por e-mail.
- **Cópia diária do backup**, que depende de três coisas:
  - os segredos `project_url` e `backup_cron_key` no Vault;
  - o mesmo valor em `BACKUP_CRON_KEY` nos segredos das Edge Functions;
  - a publicação da função `daily-backup`.
- **Edge Functions novas para publicar:** `asaas-connect`, `asaas-webhook`, `charge-create`, `charge-cancel` e `daily-backup`.
- **Migrations da Fase 4 em produção:** só depois de mesclar os PRs, com aviso antes.

Fora do escopo desta fase ou sem teste ainda:
- **Domínio próprio e vitrine do site:** aparecem como "em breve".
- **Feriados:** o prazo do suporte conta só seg a sex, das 9h às 18h, sem feriados.
- **Restaurar um backup inteiro:** só pelo suporte (`/admin`), como aprovado. O cliente baixa e confere o arquivo, mas não restaura sozinho.
- **E2E de unidades com venda e consolidado, e da conciliação com `extrato.ofx`:** não foram escritos. O isolamento e as regras estão no pgTAP de cada tarefa.
- **App em aparelho real:** as telas novas passaram em typecheck e lint, mas falta o roteiro V20 num celular.

## Riscos

- **Asaas sem teste real:** o formato do webhook e os erros da API vêm da documentação. A primeira cobrança de verdade deve ser acompanhada.
- **Pilha de 16 PRs:** a mescla precisa seguir a ordem (#86 → #101 → T14). Uma correção num PR do meio tem que ser levada para os seguintes.
- **Troca de e-mail:** o e-mail novo só vale depois do link de confirmação. Sem SMTP em produção, o link não chega, e a troca de e-mail fica sem efeito até configurar.
- **Conferência da senha atual:** a troca de senha confere a senha atual entrando de novo. Muitas tentativas erradas caem no limite de login do Supabase, que é o comportamento esperado.
