-- B1 do teste do app: unidade contável só aceita quantidade inteira. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000b1', 'dona-int@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b1", "role": "authenticated"}';
select public.create_company('Loja Inteira') as empresa \gset
select public.set_company_module(:'empresa', 'purchases', true);
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Camiseta', 'un', 3000) returning id as camiseta \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Arroz', 'kg', 800) returning id as arroz \gset
select public.set_initial_stock(:'camiseta', 10);
select public.set_initial_stock(:'arroz', 10);

select throws_ok(format($$ select public.adjust_stock(%L, -1.5, 'adjustment', 'loss') $$, :'camiseta'), '22023', null, 'un. não aceita ajuste fracionado');
select throws_ok(format($$ select public.adjust_stock(%L, 2.5, 'entry') $$, :'camiseta'), '22023', null, 'un. não aceita entrada fracionada');
select lives_ok(format($$ select public.adjust_stock(%L, -2, 'adjustment', 'loss') $$, :'camiseta'), 'un. aceita inteiro');
select lives_ok(format($$ select public.adjust_stock(%L, -1.5, 'adjustment', 'loss') $$, :'arroz'), 'kg aceita fração');
select throws_ok(format($$ select public.stock_count(%L, '[{"product_id": "%s", "counted": 7.5}]') $$, :'empresa', :'camiseta'), '22023', null, 'contagem fracionada em un. não vale');

-- Saldo antigo fracionado (antes da regra): a contagem inteira corrige.
reset role;
alter table public.stock_movements disable trigger stock_movements_quantidade_inteira;
insert into public.stock_movements (company_id, product_id, quantity, kind, reason) values (:'empresa', :'camiseta', -0.5, 'adjustment', 'other');
alter table public.stock_movements enable trigger stock_movements_quantidade_inteira;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b1", "role": "authenticated"}';
select lives_ok(format($$ select public.stock_count(%L, '[{"product_id": "%s", "counted": 7}]') $$, :'empresa', :'camiseta'), 'contagem inteira corrige saldo fracionado');
select is((select quantity from public.stock_levels where product_id = :'camiseta'), 7::numeric, 'saldo volta a inteiro');

select throws_ok(format($$ select public.create_purchase(%L, '{"items": [{"product_id": "%s", "quantity": 1.5, "unit_cost_cents": 100}]}') $$, :'empresa', :'camiseta'), '22023', null, 'compra fracionada em un. não vale');
select throws_ok(format($$ select public.create_sale(%L, '{"items": [{"product_id": "%s", "quantity": 1.5, "unit_price_cents": 3000}], "payments": [{"method": "pix", "amount_cents": 4500}]}') $$, :'empresa', :'camiseta'), '22023', null, 'venda fracionada em un. não vale');
select lives_ok(format($$ select public.create_sale(%L, '{"items": [{"product_id": "%s", "quantity": 1.5, "unit_price_cents": 800}], "payments": [{"method": "pix", "amount_cents": 1200}]}') $$, :'empresa', :'arroz'), 'venda fracionada em kg vale');

select * from finish();
rollback;
