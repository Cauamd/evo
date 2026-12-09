# 0013 — Variações, ficha técnica e custo calculado

Data: 08/12/2026

## Contexto
A Fase 2 pede variações de produto (tamanho e cor), ficha técnica que baixa insumos na venda e custo calculado, com margem por produto (plano da Fase 2, tarefa 3). O dono do produto definiu as variações como `{tamanho, cor}`.

## Decisão
- **Variação é um produto filho.** `products.parent_id` aponta para o modelo e `products.variant` guarda `{tamanho, cor}` (pelo menos um dos dois, até 30 letras cada). A variação tem preço, código, estoque, custo e ficha próprios, então estoque, "o que repor" e vendas funcionam sem mudança.
- **Regras no banco:** um nível só (variação não tem variação); só produto tem variação (não insumo nem serviço); a mesma combinação de tamanho e cor não repete no modelo (sem diferenciar maiúsculas); o modelo é da mesma empresa.
- **O modelo não se vende** enquanto tiver variação ativa: `create_sale` pede para escolher a variação. Nas telas de venda (web e app) o modelo some da lista e as variações aparecem com o nome completo ("Camiseta · M · Azul").
- **Ficha técnica:** `recipe_items` (produto vendido, insumo, quantidade por unidade vendida, na unidade do insumo). Vale para produto e serviço; insumo não tem ficha. A ficha é gravada de uma vez por `set_recipe` (lista vazia remove). Só quem edita produtos grava; a leitura segue o módulo Produtos.
- **Baixa na venda:** `create_sale` registra um movimento de saída por insumo (quantidade da ficha × quantidade vendida, com 3 casas) só para insumos que controlam estoque. O estoque do próprio produto baixa só se ele controla estoque. Cancelar a venda devolve tudo, porque o estorno soma os movimentos da venda por item. A política "bloquear" também vale para falta de insumo, e os avisos listam o insumo.
- **Custo calculado na hora:** `recipe_cost(produto)` soma quantidade × custo do insumo e arredonda no fim; `product_costs()` devolve esse valor quando há ficha, senão o custo cadastrado. Assim o custo acompanha a compra do insumo (custo médio, ADR 0011) sem recalcular nada guardado. A venda grava o custo da ficha do momento (`sale_items.unit_cost_cents`), para o lucro histórico não mudar.
- **Quem vê custo:** nada muda (ADR 0007). A ficha não mostra custo a quem não tem a permissão.
- **App:** escolhe a variação na venda e mostra lucro e custo da ficha a quem vê custo. Criar variações e editar a ficha técnica ficam na web.

## Consequências
- Produto com ficha tem o campo de custo bloqueado no cadastro e o valor manual é ignorado enquanto a ficha existir.
- Quem controla estoque do produto **e** tem ficha baixa os dois (produto pronto e insumo). Para produzir sob demanda, desligar "Controlar estoque" no produto.
- Mudar o preço de um insumo muda o custo de todos os produtos que o usam, mas não as vendas já feitas.

## Alternativas descartadas
Variações como colunas de tamanho e cor no mesmo produto (um saldo só para todas). Guardar o custo da ficha em `products.cost_cents` por gatilho (fica velho ao trocar o custo do insumo). Ficha herdada do modelo (cada variação pode gastar um insumo diferente).
