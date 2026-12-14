-- F4 T4: Unidades (principal automática, limite do plano, saldo por unidade, transferência, venda e caixa por unidade).
-- Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000e1', 'dona-un@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000e2', 'outra-un@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e1", "role": "authenticated"}';
select public.create_company('Loja Unidades', null, null, array['customers', 'products', 'stock', 'sales', 'cash', 'dashboard']) as empresa \gset

select is((select count(*)::int from public.units where company_id = :'empresa' and is_main), 1, 'empresa nova nasce com a unidade principal');
select public.main_unit(:'empresa') as principal \gset
select is(public.current_unit(:'empresa'), :'principal'::uuid, 'sem escolha, a unidade em uso é a principal');

-- Limite do plano (teste grátis = Deluxe: 2 unidades)
insert into public.units (company_id, name) values (:'empresa', 'Loja do Centro') returning id as centro \gset
select throws_ok(format($$ insert into public.units (company_id, name) values (%L, 'Terceira') $$, :'empresa'), '53400', null, 'Deluxe aceita só 2 unidades');
select throws_ok(format($$ update public.units set is_main = false where id = %L $$, :'principal'), '22023', null, 'a principal não deixa de ser principal');
select throws_ok(format($$ update public.units set active = false where id = %L $$, :'principal'), '23514', null, 'a principal não é desligada');

-- Saldo por unidade
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Caneca', 'un', 3500) returning id as caneca \gset
select public.set_initial_stock(:'caneca', 10);
select is((select quantity from public.unit_stock_levels where product_id = :'caneca' and unit_id = :'principal'), 10.000, 'estoque inicial entra na unidade em uso');

select lives_ok(format($$ select public.transfer_stock(%L, %L, %L, 4, 'Reposição do centro') $$, :'caneca', :'principal', :'centro'), 'transfere 4 para o centro');
select is((select quantity from public.unit_stock_levels where product_id = :'caneca' and unit_id = :'principal'), 6.000, 'principal fica com 6');
select is((select quantity from public.unit_stock_levels where product_id = :'caneca' and unit_id = :'centro'), 4.000, 'centro fica com 4');
select is((select quantity from public.stock_levels where product_id = :'caneca'), 10.000, 'o total não muda na transferência');
select throws_ok(format($$ select public.transfer_stock(%L, %L, %L, 5) $$, :'caneca', :'centro', :'principal'), '22023', null, 'não transfere mais do que tem');
select ok(exists (select 1 from public.audit_logs where company_id = :'empresa' and action = 'stock.transfer'), 'transferência fica na auditoria');

-- Venda e caixa na unidade em uso
select public.set_my_unit(:'empresa', :'centro');
select public.open_cash_session(:'empresa', 0) as caixa_centro \gset
select is((select unit_id from public.cash_sessions where id = :'caixa_centro'), :'centro'::uuid, 'caixa abre na unidade em uso');
select public.create_sale(:'empresa', jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'cash', 'amount_cents', 3500)))) ->> 'id' as venda \gset
select is((select unit_id from public.sales where id = :'venda'), :'centro'::uuid, 'venda fica na unidade em uso');
select is((select quantity from public.unit_stock_levels where product_id = :'caneca' and unit_id = :'centro'), 3.000, 'a venda baixa o estoque da unidade');
select is((select count(*)::int from public.cash_entries where session_id = :'caixa_centro' and kind = 'sale'), 1, 'a venda entra no caixa da unidade');

select public.set_my_unit(:'empresa', :'principal');
select lives_ok(format($$ select public.open_cash_session(%L, 0) $$, :'empresa'), 'cada unidade tem o seu caixa aberto');
select public.create_sale(:'empresa', jsonb_build_object('unit_id', :'centro', 'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3500)))) ->> 'id' as venda2 \gset
select is((select unit_id from public.sales where id = :'venda2'), :'centro'::uuid, 'venda feita offline guarda a unidade enviada');

select is((select sales_count from public.units_overview(:'empresa') where unit_id = :'centro'), 2, 'visão por unidade conta as vendas do centro');

-- Outra empresa
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e2", "role": "authenticated"}';
select is((select count(*)::int from public.units where company_id = :'empresa'), 0, 'outra empresa não vê as unidades');

select * from finish();
rollback;
