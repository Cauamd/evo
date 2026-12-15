-- F4 T3: Meu painel, metas e tarefas. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000d1', 'dona-painel@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000d2', 'func-painel@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000d3', 'outro-painel@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d1", "role": "authenticated"}';
select public.create_company('Loja Painel', null, null, array['customers', 'products', 'stock', 'sales', 'payroll']) as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'service', 'Corte', 'un', 5000) returning id as corte \gset
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000d2', 'staff');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d1", "role": "authenticated"}';

select throws_ok(format($$ insert into public.employees (company_id, name, user_id) values (%L, 'Errado', 'aaaaaaaa-0000-0000-0000-0000000000d3') $$, :'empresa'),
  '23514', null, 'só liga ficha a alguém da equipe');
insert into public.employees (company_id, name, pay_type, commission_pct, goal_cents, user_id)
  values (:'empresa', 'Bia', 'commission', 10, 20000, 'aaaaaaaa-0000-0000-0000-0000000000d2') returning id as bia \gset
insert into public.employees (company_id, name) values (:'empresa', 'Caio') returning id as caio \gset

-- A funcionária vende: a venda fica no nome dela
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d2", "role": "authenticated"}';
select public.create_sale(:'empresa', jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', :'corte', 'quantity', 2, 'unit_price_cents', 5000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 10000)))) ->> 'id' as venda \gset
select is((select seller_id from public.sales where id = :'venda'), :'bia'::uuid, 'a venda fica no nome de quem vendeu');
select is(public.my_employee_id(:'empresa'), :'bia'::uuid, 'a pessoa acha a própria ficha');
select is((public.my_panel(:'empresa') ->> 'today_count')::int, 1, 'painel conta a venda de hoje');
select is((public.my_panel(:'empresa') ->> 'month_cents')::bigint, 10000::bigint, 'painel soma o mês');
select is((public.my_panel(:'empresa') ->> 'commission_cents')::bigint, 1000::bigint, 'comissão de 10%');
select is((public.my_panel(:'empresa') -> 'employee' ->> 'goal_cents')::bigint, 20000::bigint, 'meta do mês');
select throws_ok(format($$ select public.my_panel(%L, %L) $$, :'empresa', :'caio'), '42501', null, 'funcionário não vê o painel de outro');

-- Tarefas
select lives_ok(format($$ insert into public.staff_tasks (company_id, employee_id, title) values (%L, %L, 'Conferir caixas') $$, :'empresa', :'bia'), 'anota tarefa própria');
select throws_ok(format($$ insert into public.staff_tasks (company_id, employee_id, title) values (%L, %L, 'Tarefa do Caio') $$, :'empresa', :'caio'),
  '42501', null, 'não anota para outra pessoa');
update public.staff_tasks set done = true where employee_id = :'bia';
select ok((select done_at is not null from public.staff_tasks where employee_id = :'bia'), 'marcar feito guarda a hora');

-- Dono vê o painel de qualquer um e passa tarefa
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d1", "role": "authenticated"}';
select is((public.my_panel(:'empresa', :'bia') -> 'employee' ->> 'name'), 'Bia', 'dono vê o painel da Bia');
select lives_ok(format($$ insert into public.staff_tasks (company_id, employee_id, title) values (%L, %L, 'Arrumar vitrine') $$, :'empresa', :'caio'), 'dono passa tarefa');

select * from finish();
rollback;
