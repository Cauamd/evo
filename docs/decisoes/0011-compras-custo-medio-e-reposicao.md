# 0011 — Compras, custo médio e "o que repor"

Data: 08/12/2026

## Contexto
A Fase 2 começa por fornecedores e compras. A compra mexe em estoque e em custo, então segue a regra do projeto: dinheiro e estoque ficam em RPC no banco. As regras de custo e de sugestão foram decididas pelo dono do produto em 07/12/2026.

## Decisão
- **RPCs:** `create_purchase` (cria e, se pedido, já recebe e marca como paga), `receive_purchase`, `set_purchase_paid` e `cancel_purchase`. O id da compra nasce no cliente e é a chave de idempotência: reenviar a mesma compra não cria outra. O número é sequencial por empresa.
- **Entrada no estoque:** receber gera um `stock_movements` de entrada por item ligado a um produto que controla estoque. O saldo continua sendo a soma dos movimentos.
- **Custo médio ponderado:** com "atualizar custo", o novo custo é `(saldo × custo atual + qtd × custo pago) / (saldo + qtd)`. Saldo negativo conta como zero. A conta pura está em `weightedAverageCost` (`packages/core`) e o banco repete a mesma fórmula; os dois são testados com os mesmos números.
- **Cancelar:** a compra fica no histórico como cancelada, com motivo. Se já tinha entrado no estoque, a entrada é estornada por um movimento contrário. O custo médio **não** volta ao valor anterior: o custo é só uma média informada, e desfazer a conta exigiria guardar o histórico de custos (fora do escopo da fase).
- **"O que repor":** `restock_list` devolve o que está abaixo do mínimo, com sugestão `2 × mínimo − saldo` (arredondada para cima nas unidades inteiras) e o último fornecedor usado.
- **Quem vê:** só o dono e quem tem a permissão de ver custos (ADR 0007) veem e registram compras; a RLS e as funções checam `can_purchase`.
- **App móvel:** registrar, receber, pagar e cancelar compras, e a lista "O que repor", com a mesma regra do banco. O fornecedor pode ser cadastrado na hora (nome e telefone); o cadastro completo de fornecedores fica na web.

## Consequências
- O custo mostrado no produto passa a mudar sozinho a cada compra recebida com "atualizar custo".
- Compras sem produto ligado (ex.: embalagem) entram só nas contas a pagar, sem mexer no estoque.

## Alternativas descartadas
Último custo pago (varia demais com promoção). Guardar histórico de custos para poder desfazer a média (mais tabela e tela do que a fase pede).
