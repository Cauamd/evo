# 0014 — Resumo e Dashboard calculados no banco

Data: 08/12/2026

## Contexto
Resumo de vendas, Resumo de compras e Dashboard precisam mostrar números que batem entre si e com a soma das vendas e compras (plano da Fase 2, tarefa 4).

## Decisão
- **Três funções SQL:** `sales_summary(empresa, de, até, 'day'|'month')`, `purchases_summary(...)` e `dashboard_metrics(empresa, ano, mês)`. O Dashboard chama `sales_summary` para o mês, o mês anterior e o ano, então o total do card é o mesmo do Resumo.
- **Definições:**
  - Vendido = soma das vendas confirmadas do período (canceladas só entram na contagem). Dia no fuso de São Paulo.
  - Entrou = pagamentos à vista das vendas do período + fiado recebido dentro do período (`receivable_payments`, ADR 0012).
  - Fiado em aberto = fiado das vendas do período que ainda não foi recebido.
  - Lucro estimado = vendido − custo gravado nos itens (ADR 0013). Só vem preenchido para quem tem permissão de ver custo; sem ela o campo vai `null`.
  - Compras: soma das compras não canceladas por data da compra; "a pagar" = sem `paid_at`. Exige módulo Compras e permissão de custo (`can_purchase`).
- **Módulos:** Resumo exige o módulo Relatórios; Dashboard exige Dashboard. Cards de estoque, compras e clientes só aparecem se o módulo estiver ligado e a pessoa puder ver.
- **Mês em andamento** compara com o trecho equivalente do mês anterior (1 até hoje).
- **Exportar:** planilha CSV (UTF-8 com BOM, separador `;`) e PDF pelo imprimir do navegador, sem biblioteca nova. O app mostra o resumo na home e na tela Resumo; exportar fica na web.
- **Prova:** o teste pgTAP `resumo_dashboard_test.sql` cria vendas e compras com datas e valores conhecidos e confere que o Resumo e o Dashboard batem com a soma direta das tabelas.

## Consequências
- Os relatórios antigos com filtro por cliente e por produto saíram; o Resumo agora é por período. Filtros ficam para quando pedirem.
- O alerta de estoque da barra superior ainda usa dados de exemplo até a tarefa de notificações (T6).
