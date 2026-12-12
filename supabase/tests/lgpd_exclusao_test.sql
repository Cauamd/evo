-- T9 (correções da vistoria): exclusão da empresa em 30 dias e exclusão da conta (LGPD).
-- Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000a8', 'dona-lgpd@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000a9', 'func-lgpd@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000aa', 'outra-lgpd@teste.dev', now());

-- Empresa A (da dona, com funcionário) e empresa B (de outra pessoa, não pode ser tocada)
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a8", "role": "authenticated"}';
select public.create_company('Loja LGPD A') as emp_a \gset
insert into public.customers (company_id, name) values (:'emp_a', 'Maria Souza') returning id as maria \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'emp_a', 'product', 'Caneca', 'un', 3500) returning id as caneca \gset
select public.set_initial_stock(:'caneca', 10);
select public.create_sale(:'emp_a', jsonb_build_object('customer_id', :'maria',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 2, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 7000))));
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000aa", "role": "authenticated"}';
select public.create_company('Loja LGPD B') as emp_b \gset
insert into public.customers (company_id, name) values (:'emp_b', 'Cliente da B');
reset role;
insert into public.company_members (company_id, user_id, role) values (:'emp_a', 'aaaaaaaa-0000-0000-0000-0000000000a9', 'staff');

-- Pedido de exclusão ---------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a9", "role": "authenticated"}';
select throws_ok(format($$ select public.request_company_deletion(%L, 'EXCLUIR') $$, :'emp_a'), '42501', null, 'funcionário não pede a exclusão');

set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a8", "role": "authenticated"}';
select throws_ok(format($$ select public.request_company_deletion(%L, 'excluir') $$, :'emp_a'), '22023', null, 'sem digitar EXCLUIR não vai');
select lives_ok(format($$ select public.request_company_deletion(%L, 'EXCLUIR') $$, :'emp_a'), 'dono pede a exclusão');
select is((select (deletion_scheduled_for::date - deletion_requested_at::date) from public.companies where id = :'emp_a'), 30, 'prazo de 30 dias');
select is((select count(*)::int from public.audit_logs where action = 'company.deletion_requested'), 1, 'pedido registrado na auditoria');
select is(public.request_company_deletion(:'emp_a', 'EXCLUIR'), (select deletion_scheduled_for from public.companies where id = :'emp_a'), 'pedir de novo mantém a data');

-- Durante o prazo: só leitura
select is(public.can_write(:'emp_a'), false, 'empresa agendada não grava');
select throws_ok(format($$ select public.create_sale(%L, jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 1, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3500)))) $$, :'emp_a', :'caneca'), '42501', null, 'não vende durante o prazo');
select is((select count(*)::int from public.customers where company_id = :'emp_a'), 1, 'continua lendo os dados');

-- Desfazer
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a9", "role": "authenticated"}';
select throws_ok(format($$ select public.cancel_company_deletion(%L) $$, :'emp_a'), '42501', null, 'funcionário não desfaz');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a8", "role": "authenticated"}';
select lives_ok(format($$ select public.cancel_company_deletion(%L) $$, :'emp_a'), 'dono desfaz o pedido');
select is(public.can_write(:'emp_a'), true, 'volta a gravar depois de desfazer');

-- Rotina de exclusão -----------------------------------------------------------------------------------
select public.request_company_deletion(:'emp_a', 'EXCLUIR');
reset role;
select is(public.purge_scheduled_companies(), 0, 'antes do prazo, a rotina não apaga nada');
update public.companies set deletion_scheduled_for = now() - interval '1 minute' where id = :'emp_a';
select is(public.purge_scheduled_companies(), 1, 'vencido o prazo, a rotina apaga a empresa');
select is((select count(*)::int from public.companies where id = :'emp_a'), 0, 'empresa apagada');
select is((select count(*)::int from public.sales where company_id = :'emp_a')
        + (select count(*)::int from public.products where company_id = :'emp_a')
        + (select count(*)::int from public.stock_movements where company_id = :'emp_a')
        + (select count(*)::int from public.customers where company_id = :'emp_a'), 0, 'vendas, produtos, estoque e clientes foram junto');
select is((select count(*)::int from public.customers where company_id = :'emp_b'), 1, 'a empresa B não foi tocada');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a8", "role": "authenticated"}';
select throws_ok($$ select public.purge_scheduled_companies() $$, '42501', null, 'cliente não chama a rotina');

-- Exclusão da conta ---------------------------------------------------------------------------------
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000aa", "role": "authenticated"}';
select throws_ok($$ select public.delete_my_account('apagar') $$, '22023', null, 'conta: confirmação errada');
select throws_ok($$ select public.delete_my_account('EXCLUIR MINHA CONTA') $$, '55000', null, 'dono de empresa ativa precisa excluir a empresa antes');
select public.request_company_deletion(:'emp_b', 'EXCLUIR');
select lives_ok($$ select public.delete_my_account('EXCLUIR MINHA CONTA') $$, 'com a empresa agendada, a conta pode ser excluída');
reset role;
select is((select count(*)::int from auth.users where id = 'aaaaaaaa-0000-0000-0000-0000000000aa'), 0, 'conta apagada');

select * from finish();
rollback;
