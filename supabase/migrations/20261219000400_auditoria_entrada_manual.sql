-- Teste da web (decisão D4): a entrada manual de estoque ("Colocou 5 un no estoque") também entra no registro de alterações,
-- como o ajuste e a contagem. Entrada por compra e baixa por venda continuam de fora (já têm a própria compra e a própria venda).
drop trigger if exists audit_stock_adjust on public.stock_movements;
create trigger audit_stock_adjust after insert on public.stock_movements
  for each row when (new.kind in ('adjustment', 'count', 'entry')) execute function public.audit_stock_adjust();
