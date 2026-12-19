-- Detalhe de vendas e compras (painel e relatórios da web): bate com o resumo, rateia desconto da venda e respeita acesso.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000d1', 'dona-detalhe@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000d3', 'outra-detalhe@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d1", "role": "authenticated"}';
select public.create_company('Loja Detalhe') as empresa \gset
select public.set_company_module(:'empresa', 'reports', true);
select public.set_company_module(:'empresa', 'dashboard', true);
select public.set_company_module(:'empresa', 'purchases', true);

insert into public.categories (company_id, name, kind) values (:'empresa', 'Casa', 'product') returning id as casa \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents, category_id)
values (:'empresa', 'product', 'Caneca', 'un', 3500, 1000, :'casa') returning id as caneca \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents)
values (:'empresa', 'product', 'Boné', 'un', 4500, 2000) returning id as bone \gset
insert into public.customers (company_id, name) values (:'empresa', 'Maria Souza') returning id as maria \gset
insert into public.suppliers (company_id, name) values (:'empresa', 'Atacado A') returning id as forn \gset
select public.set_initial_stock(:'caneca', 30);
select public.set_initial_stock(:'bone', 30);

-- Venda de 11500 com 1000 de desconto na venda inteira; outra sem cliente de 4500; uma cancelada.
select public.create_sale(:'empresa', jsonb_build_object('customer_id', :'maria', 'discount_cents', 1000,
  'items', jsonb_build_array(
    jsonb_build_object('product_id', :'caneca', 'quantity', 2, 'unit_price_cents', 3500),
    jsonb_build_object('product_id', :'bone', 'quantity', 1, 'unit_price_cents', 4500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 10500))));
select public.create_sale(:'empresa', jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', :'bone', 'quantity', 1, 'unit_price_cents', 4500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'cash', 'amount_cents', 4500))));
select public.create_sale(:'empresa', jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', :'bone', 'quantity', 1, 'unit_price_cents', 4500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'cash', 'amount_cents', 4500)))) ->> 'id' as cancelada \gset
select public.cancel_sale(:'cancelada', 'Cliente desistiu');

select public.sales_breakdown(:'empresa', current_date - 2, current_date + 2, null, null, 'month', 50) as v \gset

select is((:'v'::jsonb ->> 'total_cents')::bigint, 15000::bigint, 'total com o desconto da venda, sem a cancelada');
select is((:'v'::jsonb ->> 'total_cents')::bigint,
          (public.sales_summary(:'empresa', current_date - 2, current_date + 2, 'month') ->> 'total_cents')::bigint, 'bate com o resumo');
select is((:'v'::jsonb ->> 'cost_cents')::bigint, 6000::bigint, 'custo gravado nos itens');
select is((:'v'::jsonb ->> 'count')::int, 2, 'duas vendas');
select is(jsonb_array_length(:'v'::jsonb -> 'items'), 3, 'três itens no detalhe');
select is((select sum((i ->> 'total_cents')::bigint) from jsonb_array_elements(:'v'::jsonb -> 'items') i)::bigint, 15000::bigint, 'o rateio não perde centavo');
select is((select sum((c ->> 'total_cents')::bigint) from jsonb_array_elements(:'v'::jsonb -> 'by_category') c)::bigint, 15000::bigint, 'categorias somam o total');
select ok(exists (select 1 from jsonb_array_elements(:'v'::jsonb -> 'by_category') c where c ->> 'name' = 'Sem categoria'), 'produto sem categoria aparece');
select ok(exists (select 1 from jsonb_array_elements(:'v'::jsonb -> 'by_customer') c where c ->> 'name' = 'Sem cliente'), 'venda de balcão aparece');
select is((public.sales_breakdown(:'empresa', current_date - 2, current_date + 2, :'maria') ->> 'total_cents')::bigint, 10500::bigint, 'filtro por cliente');
select is((public.sales_breakdown(:'empresa', current_date - 2, current_date + 2, null, :'bone') ->> 'count')::int, 2, 'filtro por produto');
select is(jsonb_array_length(public.sales_breakdown(:'empresa', current_date - 2, current_date + 2) -> 'items'), 0, 'sem pedir, o detalhe não vem');
select throws_ok(format('select public.sales_breakdown(%L, current_date, current_date - 1)', :'empresa'), '22023', null, 'período invertido é recusado');

select public.create_purchase(:'empresa', jsonb_build_object('supplier_id', :'forn', 'payment_method', 'Boleto',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'bone', 'description', 'Boné', 'quantity', 5, 'unit_cost_cents', 2000))));
select is((public.purchases_breakdown(:'empresa', current_date - 2, current_date + 2) ->> 'total_cents')::bigint, 10000::bigint, 'compras do período');
select is((public.purchases_breakdown(:'empresa', current_date - 2, current_date + 2, null, true) ->> 'count')::int, 0, 'filtro de pagas');

set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d3", "role": "authenticated"}';
select throws_ok(format('select public.sales_breakdown(%L, current_date, current_date)', :'empresa'), '42501', null, 'outra empresa não lê as vendas');
select throws_ok(format('select public.purchases_breakdown(%L, current_date, current_date)', :'empresa'), '42501', null, 'outra empresa não lê as compras');

select * from finish();
rollback;
