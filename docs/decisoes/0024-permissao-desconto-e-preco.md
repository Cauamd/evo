# 0024 — Permissão "Dar desconto e mudar preço"

Data: 12/12/2026

## Contexto
Qualquer funcionário podia vender abaixo do preço cadastrado ou com desconto livre, na venda e no orçamento, porque o banco só conferia a soma dos pagamentos.

## Decisão
- Permissão nova `discount_prices` ("Dar desconto e mudar preço") no mesmo mecanismo de `can()` e `set_company_settings`. **Desligada por padrão**; o dono sempre pode.
- `create_sale` e `save_quote`: sem a permissão, o preço unitário tem que ser o `price_cents` do produto e não pode haver desconto de item nem da venda. Acréscimo (ex.: entrega) continua livre. Erro `42501` com mensagem em português.
- `convert_quote_to_sale` liga `evo.preco_do_orcamento` (só dentro da transação) para criar a venda com os preços do orçamento já aprovado, que foi feito por quem podia. A chave é desligada logo depois.
- Web e app: sem a permissão, preço e desconto aparecem só para leitura (o banco é quem decide).

## Consequências
- Funcionário que já vendia com desconto passa a precisar da permissão, que o dono liga em Configurações.
- Vale também para os itens de vendas offline reenviadas pelo app (o erro volta como erro de regra e a venda sai da fila com a mensagem).
