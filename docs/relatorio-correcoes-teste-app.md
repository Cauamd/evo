# Relatório das correções do teste do app

Base: `docs/relatorio-teste-app.md` e o plano `docs/plano-correcoes-teste-app.md` (T1–T24). Cada tarefa tem um PR. Nenhum foi mesclado e nenhuma migration foi aplicada em produção.

## Decisões do dono
- **P1 = B:** o lucro em % é a margem sobre o preço.
- **P2 = A:** Contas a pagar soma as compras em aberto.
- **P3 = B:** o fiado pergunta o vencimento, já com 30 dias preenchido.
- **P4 = A:** migrar o Supabase para São Paulo.
- **P5:** o teste aparece como "Teste grátis (tudo liberado)".
- **P6 = A:** sair só deste aparelho.
- **P7:** uma lista só de tipo de negócio.
- **P8:** "Usuários e convites".
- **D3:** fica "Dashboard".

## Entregue (PR → itens do relatório)
| PR | Itens |
|---|---|
| #60 | B1: unidade contável só aceita quantidade inteira (migration) |
| #61 | B9, B10: sair e sessão perdida |
| #62 (sobre #60) | B8: a contagem confirma a diferença |
| #63 | B2: o formulário leva ao erro |
| #64 | B6: Stepper no orçamento |
| #65 | B3, B4, D13, D16: caixa e compra |
| #66 | B5, D3, D6, D7, D19, D22: textos, CSV e plural (migration) |
| #67 | B7: datas em dd/mm/aaaa |
| #68 | D5, D11: leitor de tela |
| #69 | D12, D14, D17: fonte grande e teclado |
| #70 (sobre #63) | D10: "próximo" e "descartar?" |
| #71 | D1, D2, D4, D8, D20, D21: Início |
| #72 | F1: orçamento vira venda no app |
| #73 | F2, D18: mostrar inativos e reativar |
| #74 | F3: Equipe e folha fora do app |
| #75 | F4: busca de cliente na venda |
| #76 | P1: margem |
| #77 | P2: Contas a pagar com compras (migration `20261213000200`) |
| #78 (sobre #67) | P3: vencimento do fiado |
| #79 | P4: plano de migração de região (só documento) |
| #80 | P5: nome do teste |
| #81 | P7, D15: tipo de negócio |
| #82 (sobre #74) | D9, P8: Usuários e convites |
| #84 (sobre #71) | P2: o card "A pagar" do Início leva a Compras para quem não é dono |
| #85 (sobre #71) | D21: o Início mostra "Entrou" no mês |

## Ordem de merge
1. #60, depois #62.
2. #63, depois #70.
3. #67, depois #78.
4. #74, depois #82.
5. #71, depois #84 e #85 (os dois mexem no mesmo import do Início: conflito de uma linha).
6. O resto em qualquer ordem.

Os PRs #67 e #70 mexem em `clientes/form`; os PRs #60, #69, #70, #75 e #78 mexem em `vendas/nova`. Pode haver conflito pequeno, que eu resolvo no PR seguinte.

## Como retestar (build `preview` novo, fonte em 115%)
Refazer, no app e na web (360 px), o passo de reprodução de cada item do relatório. Agora o esperado é:
- 1,5 numa unidade contável é recusado.
- A contagem mostra a diferença antes de ajustar.
- A data se digita como 21/05/1990.
- No fiado, aparece "Vence em" com +30 dias.
- O orçamento aprovado tem "Virar venda".
- "Mostrar inativos" permite reativar.
- Contas a pagar lista as compras, e o card do Dashboard bate com ela.
- O lucro % é igual à margem.
- O Mais mostra "Usuários e convites" e não mostra Equipe e folha.

## Pendências
- **T23:** limpar os dados "QA". Com a migração para São Paulo (opção A, começar limpo), os dados do projeto antigo não vão para o novo, então a limpeza deixa de ser necessária. O projeto novo "EVO SP" (`lriiwizzksansrpiscbi`, sa-east-1) já foi criado, vazio. Falta o login da CLI, as migrations, a Edge Function e a troca das chaves (`plano-migracao-regiao.md`).
- **T24:** fazer o reteste no aparelho e acrescentar a seção V19 em `docs/teste-app.md`.
- **O que depende do dono:**
  - convite de funcionário;
  - conta descartável;
  - empresa de teste para a exclusão;
  - modo avião;
  - câmera;
  - biometria;
  - WhatsApp.
- **Migrations para aplicar após o merge (com aviso):** as de #60, #66 e #77.
- **T20:** a migração de região precisa do "pode" e da escolha de dados A/B (ver #79).

## Riscos
- Os PRs empilhados dependem da ordem de merge.
- A troca de região exige um novo build do app.
