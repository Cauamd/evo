# 0008 — Fila offline de vendas no app

Data: 07/12/2026

## Contexto
A ADR 0002 trocou o PowerSync por uma fila local de vendas. A Fase 1 pede venda em 3 toques no app, inclusive sem internet. A regra de venda e estoque continua só no banco (`create_sale`).

## Decisão
- A venda nasce no aparelho com um id (UUID). Esse id é a chave de idempotência do `create_sale`: reenviar a mesma venda devolve `duplicate: true` e não cria outra.
- A fila fica no AsyncStorage, uma por empresa (`evo.fila-vendas.<empresa>`). A venda entra na fila antes do envio e só sai quando o servidor confirma.
- Erro de rede mantém a venda na fila. A fila tenta de novo ao abrir o app, quando ele volta para a frente e a cada 30 s enquanto houver pendência. Também há o botão "Enviar agora".
- Erro de regra (ex.: sem estoque com a política "bloquear", produto inativado) marca a venda com o motivo. A pessoa vê a mensagem em Vendas e decide descartar. Nada é refeito em silêncio.
- A venda guarda a hora do aparelho em `sold_at` (migration `20261207000300_venda_offline.sql`). O banco nunca aceita hora no futuro: se vier, vale `now()`.
- Para vender sem internet, o app guarda uma cópia do catálogo vendável e da lista de clientes (só id, nome e preço) a cada carga online.

## Consequências
- O saldo de estoque mostrado offline é o da última cópia. O banco recalcula na hora do envio e devolve os avisos de estoque.
- Cancelamento, entrada e ajuste de estoque e cadastros continuam exigindo internet.

## Alternativas descartadas
Persistir todo o cache do TanStack Query (mais dependências e dados além do necessário para vender). Voltar ao PowerSync (ver ADR 0002).

## Ajuste de 12/12/2026 (correções da vistoria, T1)
- `create_sale` aceita `sold_at` só entre agora menos 7 dias e agora. Venda mais antiga entra com a data de hoje e a data original na observação. Assim a data antiga não escapa do limite de vendas do mês.
- O reenvio do mesmo id devolve `duplicate: true` também quando dois envios chegam juntos (trava por id e captura de `unique_violation`).
- No app, `registrar`, `sincronizar` e `descartar` passam por uma fila única de operações. Cada gravação relê o AsyncStorage e remove a venda pelo id, em vez de gravar uma cópia antiga da fila.
