-- F2 T7: teste grátis, carência, modo só leitura, assinatura pelo admin e exportação. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(27);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000c1', 'dona-ass@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000c2', 'func-ass@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000c3', 'outra-ass@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select public.create_company('Loja Assinatura') as empresa \gset

select is(public.subscription_state(:'empresa'), 'trial', 'empresa nova começa em teste');
select is((select (public.my_subscription(:'empresa') ->> 'days_left')::int), 14, '14 dias de teste');
select ok(public.can_write(:'empresa'), 'no teste pode escrever');
insert into public.customers (company_id, name) values (:'empresa', 'Maria Souza') returning id as maria \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Caneca', 'un', 3500) returning id as caneca \gset
select public.set_initial_stock(:'caneca', 10);

-- Teste vencido: só leitura
reset role;
update public.subscriptions set trial_ends_at = (now() at time zone 'America/Sao_Paulo')::date - 1 where company_id = :'empresa';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select is(public.subscription_state(:'empresa'), 'trial_expired', 'teste de ontem: vencido');
select ok(not public.can_write(:'empresa'), 'vencido não escreve');
select is((select count(*)::int from public.customers where company_id = :'empresa'), 1, 'mas ainda lê');
select throws_ok(format($$ insert into public.customers (company_id, name) values (%L, 'Outro') $$, :'empresa'), '42501', null, 'cadastro bloqueado');
select throws_ok(format($$ select public.create_sale(%L, jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 1, 'unit_price_cents', 3500)), 'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3500)))) $$, :'empresa', :'caneca'),
  '42501', null, 'venda bloqueada');
select is((select (public.my_subscription(:'empresa') ->> 'writable')::boolean), false, 'my_subscription avisa que é só leitura');

-- Exportação segue liberada para o dono
select is(jsonb_array_length(public.export_company_data(:'empresa', 'customers') -> 'rows'), 1, 'dono exporta mesmo em só leitura');
select is((public.export_company_data(:'empresa', 'customers') -> 'rows' -> 0 ->> 0), 'Maria Souza', 'linha exportada');
select is(jsonb_array_length(public.export_company_data(:'empresa', 'products') -> 'columns'), 10, 'colunas de produtos');
select throws_ok(format($$ select public.export_company_data(%L, 'tudo') $$, :'empresa'), '22023', null, 'o que exportar é validado');

-- Funcionário: não exporta, não vê o valor
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000c2', 'staff');
update public.subscriptions set status = 'active', paid_until = (now() at time zone 'America/Sao_Paulo')::date + 10, price_cents = 9900 where company_id = :'empresa';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c2", "role": "authenticated"}';
select throws_ok(format($$ select public.export_company_data(%L, 'sales') $$, :'empresa'), '42501', null, 'funcionário não exporta');
select ok((public.my_subscription(:'empresa') -> 'price_cents') = 'null'::jsonb, 'funcionário não vê o valor combinado');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select is((public.my_subscription(:'empresa') ->> 'price_cents')::int, 9900, 'dono vê o valor combinado');
select is(public.subscription_state(:'empresa'), 'active', 'paga e em dia');

-- Vencida: 7 dias de tolerância, depois só leitura
reset role;
update public.subscriptions set paid_until = (now() at time zone 'America/Sao_Paulo')::date - 3 where company_id = :'empresa';
select is(public.subscription_state(:'empresa'), 'grace', 'venceu há 3 dias: tolerância');
select ok(public.can_write(:'empresa'), 'na tolerância ainda escreve');
update public.subscriptions set paid_until = (now() at time zone 'America/Sao_Paulo')::date - 8 where company_id = :'empresa';
select is(public.subscription_state(:'empresa'), 'overdue', 'venceu há 8 dias: atrasada');
select ok(not public.can_write(:'empresa'), 'atrasada não escreve');
update public.subscriptions set status = 'canceled' where company_id = :'empresa';
select ok(not public.can_write(:'empresa'), 'cancelada não escreve');

-- Admin do Evo renova
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select throws_ok(format($$ select public.admin_set_subscription(%L, 'active', null, current_date + 30, 9900, null) $$, :'empresa'), '42501', null, 'dono comum não mexe na assinatura');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c3", "role": "authenticated", "aal": "aal2", "app_metadata": {"role": "evo_admin"}}';
select lives_ok(format($$ select public.admin_set_subscription(%L, 'active', null, (now() at time zone 'America/Sao_Paulo')::date + 30, 12000, 'Pix mensal') $$, :'empresa'), 'admin renova');
select is(public.admin_subscription(:'empresa') ->> 'state', 'active', 'admin vê a situação');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select ok(public.can_write(:'empresa'), 'renovada: volta a escrever');

-- Outra empresa não vê
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c3", "role": "authenticated"}';
select is((select count(*)::int from public.subscriptions), 0, 'outra empresa não lê a assinatura');

select * from finish();
rollback;
