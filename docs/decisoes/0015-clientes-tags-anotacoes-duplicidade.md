# 0015 — Clientes: tags, anotações e duplicidade

Data: 08/12/2026

## Decisão
- **Tags** usam a coluna `customers.tags` que já existia. Um gatilho normaliza (minúsculas, sem espaços nas pontas, sem repetir) e limita a 10 tags de até 30 letras. As telas usam a mesma regra (`normalizeTags`). A lista web filtra e busca por tag; o app edita as tags separadas por vírgula.
- **Anotações de atendimento** ficam em `customer_notes` (módulo Histórico do cliente). Não se editam: é registro com data. Apaga quem escreveu ou o dono. Visível a todos os membros.
- **Duplicidade** é um aviso, nunca um bloqueio: `find_duplicate_customers` acha clientes com o mesmo telefone ou CPF/CNPJ (só números) e a tela mostra "Maria já usa esse telefone" com atalho para o cadastro. Quem tem homônimos ou número de família pode salvar mesmo assim.
- **Mais comprados** (`customer_top_products`): os 5 itens mais comprados do cliente por quantidade, só vendas confirmadas.

## Consequências
- Telefone repetido não é erro (o `unique` quebraria famílias e empresas). O índice de telefone e documento já existentes bastam para a busca.
- Mesclar cadastros duplicados fica fora da Fase 2.
