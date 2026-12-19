-- Custo por cliente: soma só vendas confirmadas e não vaza para quem não é da empresa.
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000f1', 'dona-luc@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000f2', 'outra-luc@teste.dev', now());
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f1", "role": "authenticated"}';
select public.create_company('Loja Lucro') as empresa \gset
insert into public.customers (company_id, name) values (:'empresa', 'Ana') returning id as ana \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents)
values (:'empresa', 'service', 'Corte', 'un', 5000, 2000) returning id as corte \gset
select public.create_sale(:'empresa', jsonb_build_object(
  'customer_id', :'ana',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'corte', 'quantity', 2, 'unit_price_cents', 5000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 10000)))) as v1 \gset

select is((select cost_cents from public.customer_costs(:'empresa') where customer_id = :'ana'), 4000::bigint, 'custo das compras da Ana');
select public.cancel_sale((select id from public.sales where company_id = :'empresa'), 'engano');
select is((select count(*) from public.customer_costs(:'empresa')), 0::bigint, 'venda cancelada não conta');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f2", "role": "authenticated"}';
select is((select count(*) from public.customer_costs(:'empresa')), 0::bigint, 'outra empresa não lê');

select * from finish();
rollback;
