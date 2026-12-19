-- Total vendido por pessoa no mês (Equipe, web): só o dono, só vendas confirmadas do mês.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000e1', 'dona-vend@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000e2', 'outra-vend@teste.dev', now());
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e1", "role": "authenticated"}';
select public.create_company('Loja Vendedor') as empresa \gset
select public.set_company_module(:'empresa', 'payroll', true);
insert into public.employees (company_id, name, pay_type, amount_cents, commission_pct, pay_day)
values (:'empresa', 'Bia', 'monthly', 100000, 5, 5) returning id as bia \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents)
values (:'empresa', 'service', 'Corte', 'un', 5000, 0) returning id as corte \gset
select public.create_sale(:'empresa', jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', :'corte', 'quantity', 2, 'unit_price_cents', 5000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 10000)))) ->> 'id' as v1 \gset
select public.set_sale_seller(:'v1', :'bia');
select to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM') as mes \gset

select is((select total_cents from public.seller_sales(:'empresa', :'mes') where employee_id = :'bia'), 10000::bigint, 'soma o que a Bia vendeu');
select public.cancel_sale(:'v1', 'Cliente desistiu');
select is((select count(*)::int from public.seller_sales(:'empresa', :'mes')), 0, 'cancelada não conta');
select throws_ok(format('select * from public.seller_sales(%L, %L)', :'empresa', '2026-13'), '22023', null, 'mês inválido');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e2", "role": "authenticated"}';
select throws_ok(format('select * from public.seller_sales(%L, %L)', :'empresa', '2026-12'), '42501', null, 'outra pessoa não lê');

select * from finish();
rollback;
