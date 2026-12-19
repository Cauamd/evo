-- Teste da web (CAI-19): a sangria de R$ 500,00 foi aceita com R$ 50,00 na gaveta e o dinheiro ficou em −R$ 450,00.
-- A sangria agora só tira o que tem na gaveta (cash_expected). Suprimento continua livre.
create or replace function public.cash_move(p_company uuid, p_kind text, p_amount_cents bigint, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session uuid;
  v_gaveta bigint;
begin
  perform public.cash_guard(p_company);
  if p_kind not in ('withdrawal', 'deposit') then
    raise exception 'Tipo de movimento inválido.' using errcode = '22023';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'Informe um valor maior que zero.' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_note, ''))) < 3 then
    raise exception 'Explique o motivo.' using errcode = '22023';
  end if;
  -- Trava o caixa aberto: duas sangrias ao mesmo tempo não passam do que tem na gaveta.
  select id into v_session from public.cash_sessions where company_id = p_company and closed_at is null for update;
  if v_session is null then
    raise exception 'Abra o caixa primeiro.' using errcode = '22023';
  end if;
  if p_kind = 'withdrawal' then
    v_gaveta := public.cash_expected(v_session);
    if p_amount_cents > greatest(v_gaveta, 0) then
      raise exception 'Só tem R$ % na gaveta. Não dá para tirar mais do que isso.',
        replace(to_char(greatest(v_gaveta, 0) / 100.0, 'FM999999990.00'), '.', ',') using errcode = '22023';
    end if;
  end if;
  insert into public.cash_entries (company_id, session_id, kind, method, amount_cents, note)
  values (p_company, v_session, p_kind, 'cash', p_amount_cents, left(btrim(p_note), 200));
end;
$$;
