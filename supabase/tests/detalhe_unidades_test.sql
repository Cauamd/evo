-- Complemento da visão de unidades: recebido hoje sem fiado, equipe por unidade, mais vendidos e isolamento.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000e1', 'dona-det@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000e2', 'outra-det@teste.dev', now());
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e1", "role": "authenticated"}';
select public.create_company('Loja Detalhe') as empresa \gset
select public.set_company_module(:'empresa', 'payroll', true);
select public.main_unit(:'empresa') as principal \gset
insert into public.units (company_id, name) values (:'empresa', 'Centro') returning id as centro \gset
insert into public.employees (company_id, name, pay_type, amount_cents, commission_pct, pay_day, unit_id)
values (:'empresa', 'Bia', 'monthly', 100000, 5, 5, :'centro');
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents)
values (:'empresa', 'service', 'Corte', 'un', 5000, 0) returning id as corte \gset
select public.create_sale(:'empresa', jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', :'corte', 'quantity', 2, 'unit_price_cents', 5000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 10000)))) as v1 \gset

select is((select received_today_cents from public.units_detail(:'empresa') where unit_id = :'principal'), 10000::bigint, 'recebido hoje na principal');
select is((select received_today_cents from public.units_detail(:'empresa') where unit_id = :'centro'), 0::bigint, 'nada recebido no centro');
select is((select staff_count from public.units_detail(:'empresa') where unit_id = :'centro'), 1, 'uma pessoa no centro');
select is((select top_items from public.units_detail(:'empresa') where unit_id = :'principal'), array['Corte'], 'mais vendido da principal');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e2", "role": "authenticated"}';
select throws_ok(format('select * from public.units_detail(%L)', :'empresa'), '42501', null, 'outra pessoa não lê');

select * from finish();
rollback;
