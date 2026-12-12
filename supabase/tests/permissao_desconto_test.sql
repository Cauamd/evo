-- T8 (correções da vistoria): permissão "Dar desconto e mudar preço" (discount_prices).
-- Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000f6', 'dona-desc@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000f7', 'func-desc@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f6", "role": "authenticated"}';
select public.create_company('Loja Desconto', null, null, array['customers', 'products', 'stock', 'sales', 'quotes']) as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Caneca', 'un', 3500) returning id as caneca \gset
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000f7', 'staff');

-- Dono sempre pode dar desconto e mudar preço
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f6", "role": "authenticated"}';
select lives_ok(format($$ select public.create_sale(%L, jsonb_build_object('discount_cents', 500,
  'items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 1, 'unit_price_cents', 3000, 'discount_cents', 100)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 2400)))) $$, :'empresa', :'caneca'), 'dono muda preço e dá desconto');

-- Funcionário sem a permissão (padrão): só o preço cadastrado, sem desconto
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f7", "role": "authenticated"}';
select lives_ok(format($$ select public.create_sale(%L, jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 1, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3500)))) $$, :'empresa', :'caneca'), 'funcionário vende pelo preço cadastrado');
select throws_ok(format($$ select public.create_sale(%L, jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 1, 'unit_price_cents', 3000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3000)))) $$, :'empresa', :'caneca'), '42501', null, 'funcionário não muda o preço');
select throws_ok(format($$ select public.create_sale(%L, jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 1, 'unit_price_cents', 3500, 'discount_cents', 100)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3400)))) $$, :'empresa', :'caneca'), '42501', null, 'funcionário não dá desconto no item');
select throws_ok(format($$ select public.create_sale(%L, jsonb_build_object('discount_cents', 500,
  'items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 1, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3000)))) $$, :'empresa', :'caneca'), '42501', null, 'funcionário não dá desconto na venda');
select throws_ok(format($$ select public.save_quote(%L, jsonb_build_object('customer_name', 'X',
  'items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 1, 'unit_price_cents', 3000)))) $$, :'empresa', :'caneca'), '42501', null, 'funcionário não muda preço no orçamento');
select lives_ok(format($$ select public.save_quote(%L, jsonb_build_object('customer_name', 'X',
  'items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 1, 'unit_price_cents', 3500)))) $$, :'empresa', :'caneca'), 'funcionário orça pelo preço cadastrado');

-- Dono libera a permissão: o funcionário passa
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f6", "role": "authenticated"}';
select public.set_company_settings(:'empresa', '{"permissions": {"discount_prices": true}}');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f7", "role": "authenticated"}';
select lives_ok(format($$ select public.create_sale(%L, jsonb_build_object('discount_cents', 500,
  'items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 1, 'unit_price_cents', 3500, 'discount_cents', 100)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 2900)))) $$, :'empresa', :'caneca'), 'com a permissão, o funcionário dá desconto');

-- Dono tira a permissão e o dono orça com preço especial; o funcionário converte com o preço do orçamento
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f6", "role": "authenticated"}';
select public.set_company_settings(:'empresa', '{"permissions": {"discount_prices": false}}');
select (public.save_quote(:'empresa', jsonb_build_object('customer_name', 'Cliente Especial', 'send', true,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 3000)))) ->> 'id') as orc \gset
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f7", "role": "authenticated"}';
select lives_ok(format($$ select public.convert_quote_to_sale(%L, '[{"method": "pix", "amount_cents": 3000}]'::jsonb) $$, :'orc'),
  'funcionário converte o orçamento do dono com o preço combinado');
select is((select total_cents from public.sales where id = :'orc'), 3000::bigint, 'a venda saiu com o preço do orçamento');
select throws_ok(format($$ select public.create_sale(%L, jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 1, 'unit_price_cents', 3000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3000)))) $$, :'empresa', :'caneca'), '42501', null,
  'depois da conversão, a regra volta: sem permissão, sem mudar o preço');

-- Permissão desconhecida continua recusada e a nova aceita sim/não
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f6", "role": "authenticated"}';
select throws_ok(format($$ select public.set_company_settings(%L, '{"permissions": {"discount_prices": "talvez"}}') $$, :'empresa'), '22023', null, 'a permissão precisa ser sim ou não');

reset role;
select * from finish();
rollback;
