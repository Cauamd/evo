-- Teste da web (EST-13): com saldo 3 e mínimo 3, a aba Saldo marcava "Está acabando" (regra 11: igual ou abaixo do mínimo),
-- mas "O que repor" dizia "Nada para repor" porque usava "abaixo do mínimo". Agora usa a mesma regra: igual ou abaixo.
-- A função já foi ajustada por migration posterior (permissão por tela); a definição em uso recebe a troca.
do $patch$
declare
  v_def text;
  v_old text;
begin
  v_def := pg_get_functiondef('public.restock_list(uuid)'::regprocedure);
  v_old := v_def;
  v_def := replace(v_def, 'and coalesce(l.quantity, 0) < p.min_stock', 'and coalesce(l.quantity, 0) <= p.min_stock');
  if v_def = v_old then
    raise exception 'restock_list: trecho esperado não encontrado';
  end if;
  execute v_def;
end;
$patch$;
