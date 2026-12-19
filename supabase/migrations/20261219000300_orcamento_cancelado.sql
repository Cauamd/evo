-- Teste da web (decisão D3): orçamento cancelado pela loja ganha situação própria "Cancelado" (antes virava "Recusado",
-- como se o cliente tivesse dito não). O cliente vê "Cancelado pela loja"; recusa do cliente continua "declined".

-- 1) Nova situação permitida
do $c$
declare
  v_nome text;
begin
  for v_nome in
    select conname from pg_constraint
    where conrelid = 'public.quotes'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%declined%'
  loop
    execute format('alter table public.quotes drop constraint %I', v_nome);
  end loop;
end;
$c$;
alter table public.quotes add constraint quotes_status_check
  check (status in ('draft', 'sent', 'approved', 'paid', 'declined', 'canceled'));

-- 2) Cancelar pela loja grava "canceled" e entra na auditoria (as funções já foram ajustadas por migrations
--    posteriores, então a definição em uso recebe só a troca).
do $patch$
declare
  v_def text;
  v_old text;
begin
  v_def := pg_get_functiondef('public.decline_quote_internal(uuid)'::regprocedure);
  v_old := v_def;
  v_def := replace(v_def, 'update public.quotes set status = ''declined'', decided_at = now() where id = p_quote;',
    'update public.quotes set status = ''canceled'', decided_at = now() where id = p_quote;
  insert into public.audit_logs (company_id, user_id, action, detail)
  values (v_q.company_id, auth.uid(), ''quote_canceled'', jsonb_build_object(''quote'', v_q.number));');
  v_def := replace(v_def, 'Este orçamento não pode mais ser recusado.', 'Este orçamento não pode mais ser cancelado.');
  if v_def = v_old then
    raise exception 'decline_quote_internal: trecho esperado não encontrado';
  end if;
  execute v_def;
end;
$patch$;

-- 3) Quem abre o link de um orçamento cancelado recebe um aviso claro em vez de "já foi respondido"
do $patch$
declare
  v_def text;
  v_old text;
begin
  v_def := pg_get_functiondef('public.decide_quote(text, boolean, text, text)'::regprocedure);
  v_old := v_def;
  v_def := replace(v_def, 'if v_q.status <> ''sent'' then',
    'if v_q.status = ''canceled'' then
    raise exception ''Este orçamento foi cancelado pela loja.'' using errcode = ''22023'';
  end if;
  if v_q.status <> ''sent'' then');
  if v_def = v_old then
    raise exception 'decide_quote: trecho esperado não encontrado';
  end if;
  execute v_def;
end;
$patch$;

-- 4) O que a loja já tinha cancelado antes desta mudança está como "declined" sem IP (só a recusa do cliente grava IP)
update public.quotes set status = 'canceled' where status = 'declined' and decided_ip is null and decided_at is not null;
