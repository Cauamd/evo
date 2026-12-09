-- F3 T11: código de barras e contagem de inventário. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000a4', 'dona-inv@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000a5', 'outra-inv@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a4", "role": "authenticated"}';
select public.create_company('Loja Inventario') as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents, barcode) values (:'empresa', 'product', 'Caneca', 'un', 3500, '7891000100103') returning id as caneca \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Copo', 'un', 1500) returning id as copo \gset
select public.set_initial_stock(:'caneca', 10);
select public.set_initial_stock(:'copo', 4);

select throws_ok(format($$ insert into public.products (company_id, kind, name, unit, price_cents, barcode) values (%L, 'product', 'Outro', 'un', 100, '7891000100103') $$, :'empresa'), '23505', null, 'código de barras único por empresa');
select is(public.product_by_barcode(:'empresa', '7891000100103'), :'caneca'::uuid, 'acha o produto pelo código');
select ok(public.product_by_barcode(:'empresa', '0000') is null, 'código desconhecido devolve nada');

select is(jsonb_array_length(public.stock_count(:'empresa', jsonb_build_array(
  jsonb_build_object('product_id', :'caneca', 'counted', 8), jsonb_build_object('product_id', :'copo', 'counted', 4)))), 1, 'só ajusta o que difere');
select is((select quantity from public.stock_levels where product_id = :'caneca'), 8::numeric, 'saldo ajustado para o contado');
select is((select count(*)::int from public.audit_logs where company_id = :'empresa' and action = 'stock.adjust'), 1, 'ajuste auditado');
select throws_ok(format($$ select public.stock_count(%L, '[{"product_id": "%s", "counted": -1}]') $$, :'empresa', :'caneca'), '22023', null, 'contagem negativa não vale');
select throws_ok(format($$ select public.stock_count(%L, '[]') $$, :'empresa'), '22023', null, 'lista vazia não vale');

set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a5", "role": "authenticated"}';
select throws_ok(format($$ select public.stock_count(%L, '[{"product_id": "%s", "counted": 1}]') $$, :'empresa', :'caneca'), '42501', null, 'estranho não conta o estoque');

reset role;
update public.subscriptions set trial_ends_at = (now() at time zone 'America/Sao_Paulo')::date - 1 where company_id = :'empresa';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a4", "role": "authenticated"}';
select throws_ok(format($$ select public.stock_count(%L, '[{"product_id": "%s", "counted": 1}]') $$, :'empresa', :'caneca'), '53400', null, 'Essencial não tem contagem');

select * from finish();
rollback;
