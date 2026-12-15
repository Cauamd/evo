-- Fase 4 (T14): isolamento das tabelas novas. A dona da empresa A não lê, não altera e não apaga
-- nada da empresa B, em todas as tabelas com company_id (as da Fase 4 com dado semeado em B).
-- Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000004a1', 'dona-f4a@teste.dev', now()),
  ('bbbbbbbb-0000-0000-0000-0000000004b1', 'dono-f4b@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000004a1", "role": "authenticated"}';
select public.create_company('Loja F4 A', null, null, array['customers', 'products', 'stock', 'sales', 'payroll']) as emp_a \gset
set local request.jwt.claims = '{"sub": "bbbbbbbb-0000-0000-0000-0000000004b1", "role": "authenticated"}';
select public.create_company('Loja F4 B', null, null, array['customers', 'products', 'stock', 'sales', 'payroll']) as emp_b \gset
reset role;

-- Um registro em cada tabela nova da Fase 4, na empresa B (semeado sem RLS).
insert into public.customers (company_id, name) values (:'emp_b', 'Cliente da B') returning id as cli_b \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'emp_b', 'product', 'Produto da B', 'un', 1000) returning id as prod_b \gset
insert into public.employees (company_id, name, pay_type, amount_cents) values (:'emp_b', 'Funcionária da B', 'daily', 10000) returning id as func_b \gset
insert into public.staff_tasks (company_id, employee_id, title) values (:'emp_b', :'func_b', 'Arrumar a vitrine');
insert into public.units (company_id, name) values (:'emp_b', 'Filial da B') returning id as unid_b \gset
insert into public.unit_stock_levels (company_id, product_id, unit_id) values (:'emp_b', :'prod_b', :'unid_b');
insert into public.expenses (company_id, description, category, amount_cents, starts_on) values (:'emp_b', 'Aluguel', 'Aluguel', 150000, current_date);
insert into public.statement_imports (company_id, file_name, source) values (:'emp_b', 'extrato.ofx', 'ofx') returning id as imp_b \gset
insert into public.statement_lines (company_id, import_id, line_hash, posted_on, description, amount_cents) values (:'emp_b', :'imp_b', 'abc123', current_date, 'PIX recebido', 5000);
insert into public.gateway_accounts (company_id, environment, key_hint, secret_id, webhook_token_hash) values (:'emp_b', 'sandbox', '1234', gen_random_uuid(), 'hash');
insert into public.gateway_customers (company_id, customer_id, environment, provider_ref) values (:'emp_b', :'cli_b', 'sandbox', 'cus_1');
insert into public.gateway_events (company_id, event_id, event) values (:'emp_b', 'evt_1', 'PAYMENT_RECEIVED');
insert into public.charges (company_id, number, customer_id, amount_cents, method, due_on, description, environment, provider_ref)
values (:'emp_b', 1, :'cli_b', 5000, 'pix', current_date, 'Cobrança da B', 'sandbox', 'pay_1') returning id as cob_b \gset
insert into public.reminder_queue (company_id, source_key, customer_id, kind, due_on, scheduled_at, charge_id)
values (:'emp_b', 'charge:1', :'cli_b', 'due', current_date, now(), :'cob_b');
insert into public.sites (company_id, slug) values (:'emp_b', 'loja-f4-b') returning id as site_b \gset
insert into public.site_leads (company_id, site_id, name, phone, message) values (:'emp_b', :'site_b', 'Visitante', '14991121573', 'Quero saber o preço');
insert into public.change_history (company_id, entity, table_name, record_id, title) values (:'emp_b', 'produto', 'products', :'prod_b', 'Produto da B');
insert into public.support_tickets (company_id, number, subject, description) values (:'emp_b', 1, 'Dúvida da B', 'Como faço para vender fiado?') returning id as cham_b \gset
insert into public.support_replies (company_id, ticket_id, author, body) values (:'emp_b', :'cham_b', 'evo', 'Abra a venda e escolha Fiado.');
insert into public.training_requests (company_id, preferred_date, preferred_time) values (:'emp_b', current_date + 7, '10:00');

-- Funções auxiliares (desfeitas no rollback). Rodam com o papel de quem chama (sem security definer).
create function public.iso_f4_tabelas() returns text[] language sql stable as $$
  select array['staff_tasks', 'units', 'unit_stock_levels', 'expenses', 'statement_imports', 'statement_lines',
    'gateway_accounts', 'gateway_customers', 'gateway_events', 'charges', 'reminder_queue', 'sites', 'site_leads',
    'change_history', 'support_tickets', 'support_replies', 'training_requests'];
$$;

create function public.iso_todas_tabelas() returns text[] language sql stable as $$
  select array_agg(c.table_name::text order by c.table_name)
  from information_schema.columns c
  join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
  where c.table_schema = 'public' and c.column_name = 'company_id';
$$;

-- Tabelas onde a pessoa atual enxerga (ou altera/apaga) alguma linha da empresa informada.
create function public.iso_vazamentos(p_company uuid, p_acao text) returns text[] language plpgsql as $$
declare
  t text;
  n int;
  fora text[] := '{}';
begin
  foreach t in array public.iso_todas_tabelas() loop
    begin
      if p_acao = 'ler' then
        execute format('select count(*) from public.%I where company_id = $1', t) into n using p_company;
      elsif p_acao = 'alterar' then
        execute format('update public.%I set company_id = company_id where company_id = $1', t) using p_company;
        get diagnostics n = row_count;
      else
        execute format('delete from public.%I where company_id = $1', t) using p_company;
        get diagnostics n = row_count;
      end if;
    exception when insufficient_privilege then
      n := 0; -- sem permissão nenhuma também é isolamento
    end;
    if n > 0 then fora := fora || t; end if;
  end loop;
  return fora;
end;
$$;
grant execute on function public.iso_f4_tabelas(), public.iso_todas_tabelas(), public.iso_vazamentos(uuid, text) to authenticated;

-- O semeio cobriu todas as tabelas novas.
select is(
  (select array_agg(t order by t) from unnest(public.iso_f4_tabelas()) t
   where not exists (select 1 from unnest(public.iso_todas_tabelas()) x where x = t)),
  null,
  'todas as tabelas novas da Fase 4 têm company_id'
);
create temp table iso_semeadas as
select t from unnest(public.iso_f4_tabelas()) t;
select is(
  (select array_agg(t order by t) from iso_semeadas s
   where (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from public.%I where company_id = %L', s.t, :'emp_b'), false, true, '')))[1]::text::int = 0),
  null,
  'a empresa B tem um registro em cada tabela nova'
);
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity), 0,
  'RLS ligado em todas as tabelas, inclusive as novas'
);

-- A dona da A não chega em nada da B.
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000004a1", "role": "authenticated"}';
select is(public.iso_vazamentos(:'emp_b', 'ler'), '{}'::text[], 'a dona da A não lê nenhuma linha da B');
select is(public.iso_vazamentos(:'emp_b', 'alterar'), '{}'::text[], 'a dona da A não altera nenhuma linha da B');
select is(public.iso_vazamentos(:'emp_b', 'apagar'), '{}'::text[], 'a dona da A não apaga nenhuma linha da B');
select throws_ok(
  format($$ insert into public.staff_tasks (company_id, employee_id, title) values (%L, %L, 'Tarefa intrusa') $$, :'emp_b', :'func_b'), '42501', null,
  'a dona da A não cria tarefa para a equipe da B'
);
reset role;

-- Nada da B sumiu ou mudou de empresa.
select is(
  (select array_agg(t order by t) from iso_semeadas s
   where (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from public.%I where company_id = %L', s.t, :'emp_b'), false, true, '')))[1]::text::int = 0),
  null,
  'depois das tentativas, a B continua com tudo'
);

select * from finish();
rollback;
