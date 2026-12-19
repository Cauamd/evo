-- Teste da web (CAI-19): a sangria de R$ 500,00 foi aceita com R$ 50,00 na gaveta e o dinheiro ficou em −R$ 450,00.
-- A sangria agora só tira o que tem na gaveta (cash_expected). Suprimento continua livre.
-- A função já foi ajustada por migrations anteriores (permissão por tela, caixa da unidade); por isso a definição
-- em uso é que recebe o trecho novo, em vez de ser recriada do zero.
do $patch$
declare
  v_def text;
  v_old text;
begin
  v_def := pg_get_functiondef('public.cash_move(uuid, text, bigint, text)'::regprocedure);
  v_old := v_def;

  -- variável nova
  v_def := replace(v_def, E'  v_session uuid;\n', E'  v_session uuid;\n  v_gaveta bigint;\n');
  -- trava o caixa aberto: duas sangrias ao mesmo tempo não passam do que tem na gaveta
  v_def := replace(v_def, 'and closed_at is null;', 'and closed_at is null for update;');
  -- limite da sangria, logo antes de gravar o lançamento
  v_def := replace(v_def, 'insert into public.cash_entries (company_id, session_id, kind, method, amount_cents, note)', $frag$if p_kind = 'withdrawal' then
    v_gaveta := public.cash_expected(v_session);
    if p_amount_cents > greatest(v_gaveta, 0) then
      raise exception 'Só tem R$ % na gaveta. Não dá para tirar mais do que isso.',
        replace(to_char(greatest(v_gaveta, 0) / 100.0, 'FM999999990.00'), '.', ',') using errcode = '22023';
    end if;
  end if;
  insert into public.cash_entries (company_id, session_id, kind, method, amount_cents, note)$frag$);

  if v_def = v_old or position('v_gaveta bigint' in v_def) = 0 or position('for update' in v_def) = 0 or position('Só tem R$' in v_def) = 0 then
    raise exception 'cash_move: trecho esperado não encontrado';
  end if;
  execute v_def;
end;
$patch$;
