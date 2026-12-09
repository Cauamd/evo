-- F2 T3: variações, ficha técnica, baixa de insumos e custo calculado. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(29);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000f1', 'dona-ficha@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000f2', 'func-ficha@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000f3', 'outra-ficha@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f1", "role": "authenticated"}';
select public.create_company('Loja Ficha') as empresa \gset

insert into public.products (company_id, kind, name, unit, price_cents, cost_cents)
values (:'empresa', 'product', 'Camiseta', 'un', 5000, 0) returning id as camiseta \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents)
values (:'empresa', 'supply', 'Tecido', 'kg', 0, 5000) returning id as tecido \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents)
values (:'empresa', 'supply', 'Linha', 'un', 0, 200) returning id as linha \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents)
values (:'empresa', 'service', 'Estampa', 'un', 1500, 0) returning id as estampa \gset
select public.set_initial_stock(:'tecido', 10);
select public.set_initial_stock(:'linha', 20);

-- Variações -----------------------------------------------------------------
insert into public.products (company_id, kind, name, unit, price_cents, parent_id, variant)
values (:'empresa', 'product', 'Camiseta · M · Azul', 'un', 5000, :'camiseta', '{"tamanho": "M", "cor": "Azul"}') returning id as cam_m \gset
insert into public.products (company_id, kind, name, unit, price_cents, parent_id, variant)
values (:'empresa', 'product', 'Camiseta · G · Azul', 'un', 5500, :'camiseta', '{"tamanho": "G", "cor": "Azul"}') returning id as cam_g \gset
select public.set_initial_stock(:'cam_m', 5);

select is((select count(*)::int from public.products where parent_id = :'camiseta'), 2, 'modelo com duas variações');
select throws_ok(format($$ insert into public.products (company_id, kind, name, unit, price_cents, parent_id, variant)
  values (%L, 'product', 'Camiseta · m · azul', 'un', 1, %L, '{"tamanho": "m", "cor": "azul"}') $$, :'empresa', :'camiseta'),
  '23505', null, 'mesma combinação de tamanho e cor não repete');
select throws_ok(format($$ insert into public.products (company_id, kind, name, unit, price_cents, parent_id, variant)
  values (%L, 'product', 'Filha da filha', 'un', 1, %L, '{"tamanho": "P"}') $$, :'empresa', :'cam_m'),
  '23514', null, 'variação não tem variações');
select throws_ok(format($$ insert into public.products (company_id, kind, name, unit, price_cents, parent_id, variant)
  values (%L, 'product', 'Sem cor nem tamanho', 'un', 1, %L, '{}') $$, :'empresa', :'camiseta'),
  '23514', null, 'variação precisa de tamanho ou cor');
select throws_ok(format($$ insert into public.products (company_id, kind, name, unit, price_cents, parent_id, variant)
  values (%L, 'product', 'Chave estranha', 'un', 1, %L, '{"tamanho": "P", "marca": "X"}') $$, :'empresa', :'camiseta'),
  '23514', null, 'só tamanho e cor');
select throws_ok(format($$ insert into public.products (company_id, kind, name, unit, price_cents, parent_id, variant)
  values (%L, 'service', 'Serviço filho', 'un', 1, %L, '{"tamanho": "P"}') $$, :'empresa', :'camiseta'),
  '23514', null, 'só produto tem variação');
reset role;
select throws_ok(format($$ update public.products set parent_id = %L, variant = '{"tamanho": "P"}' where id = %L $$, :'cam_g', :'camiseta'),
  '23514', null, 'modelo com variações não vira variação');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f1", "role": "authenticated"}';

-- Venda: o modelo não se vende, a variação sim -----------------------------------
select throws_ok(format($$ select public.create_sale(%L, jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 1, 'unit_price_cents', 5000)), 'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 5000)))) $$, :'empresa', :'camiseta'),
  '22023', null, 'não vende o modelo com variações');

-- Ficha técnica -------------------------------------------------------------------
select lives_ok(format($$ select public.set_recipe(%L, jsonb_build_array(
  jsonb_build_object('supply_id', %L, 'quantity', 0.8), jsonb_build_object('supply_id', %L, 'quantity', 1))) $$, :'cam_m', :'tecido', :'linha'),
  'grava a ficha da variação M');
-- custo = 0,8 kg × R$ 50,00 + 1 × R$ 2,00 = R$ 42,00
select is((select cost_cents from public.product_costs(:'empresa') where product_id = :'cam_m'), 4200::bigint, 'custo vem da ficha');
select is((select cost_cents from public.product_costs(:'empresa') where product_id = :'cam_g'), 0::bigint, 'sem ficha, vale o custo cadastrado');
select throws_ok(format($$ select public.set_recipe(%L, jsonb_build_array(jsonb_build_object('supply_id', %L, 'quantity', 1))) $$, :'cam_m', :'cam_g'),
  '22023', null, 'só insumo entra na ficha');
select throws_ok(format($$ select public.set_recipe(%L, jsonb_build_array(jsonb_build_object('supply_id', %L, 'quantity', 1), jsonb_build_object('supply_id', %L, 'quantity', 2))) $$, :'cam_m', :'linha', :'linha'),
  '22023', null, 'insumo repetido é recusado');
select throws_ok(format($$ select public.set_recipe(%L, jsonb_build_array(jsonb_build_object('supply_id', %L, 'quantity', 0))) $$, :'cam_m', :'linha'),
  '22023', null, 'quantidade zero é recusada');
select throws_ok(format($$ select public.set_recipe(%L, jsonb_build_array(jsonb_build_object('supply_id', %L, 'quantity', 1))) $$, :'tecido', :'linha'),
  '22023', null, 'insumo não tem ficha');
select is((select count(*)::int from public.recipe_items where product_id = :'cam_m'), 2, 'ficha recusada não mexe na que já existe');

-- A ficha acompanha o custo do insumo
update public.products set cost_cents = 6000 where id = :'tecido';
select is((select cost_cents from public.product_costs(:'empresa') where product_id = :'cam_m'), 5000::bigint, 'custo muda quando o insumo encarece');
update public.products set cost_cents = 5000 where id = :'tecido';

-- Venda de 2 camisetas M: baixa o produto e os insumos
select public.create_sale(:'empresa', jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', :'cam_m', 'quantity', 2, 'unit_price_cents', 5000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 10000))
)) ->> 'id' as venda \gset
select is((select quantity from public.stock_levels where product_id = :'cam_m'), 3::numeric, 'baixa a variação vendida');
select is((select quantity from public.stock_levels where product_id = :'tecido'), 8.4::numeric, 'baixa o tecido da ficha (2 × 0,8)');
select is((select quantity from public.stock_levels where product_id = :'linha'), 18::numeric, 'baixa a linha da ficha (2 × 1)');
select is((select cost_cents from public.sale_costs(:'empresa', array[:'venda'::uuid])), 8400::bigint, 'a venda guarda o custo da ficha (2 × R$ 42,00)');

-- Cancelar devolve produto e insumos
select public.cancel_sale(:'venda', 'cliente desistiu');
select is((select quantity from public.stock_levels where product_id = :'tecido'), 10::numeric, 'cancelar devolve o tecido');
select is((select quantity from public.stock_levels where product_id = :'cam_m'), 5::numeric, 'cancelar devolve a camiseta');

-- Serviço também pode ter ficha (e não tem estoque próprio)
select lives_ok(format($$ select public.set_recipe(%L, jsonb_build_array(jsonb_build_object('supply_id', %L, 'quantity', 0.1))) $$, :'estampa', :'tecido'), 'serviço com ficha');

-- Política "bloquear": sem insumo, não vende
select public.set_company_settings(:'empresa', '{"stock_policy": "block"}');
select throws_ok(format($$ select public.create_sale(%L, jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', %L, 'quantity', 20, 'unit_price_cents', 5000)), 'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 100000)))) $$, :'empresa', :'cam_m'),
  '23514', null, 'bloqueia quando falta insumo (ou produto)');

-- Funcionário sem ver custo: não vê custo da ficha nem edita a ficha
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000f2', 'staff');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f2", "role": "authenticated"}';
select is((select count(*)::int from public.product_costs(:'empresa')), 0, 'funcionário não vê custo, nem o da ficha');
select throws_ok(format($$ select public.set_recipe(%L, '[]') $$, :'cam_m'), '42501', null, 'funcionário não edita a ficha');

-- Outra empresa não vê nem mexe
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f3", "role": "authenticated"}';
select public.create_company('Outra Ficha') as outra \gset
select is((select count(*)::int from public.recipe_items), 0, 'outra empresa não lê fichas');
select throws_ok(format($$ select public.set_recipe(%L, '[]') $$, :'cam_m'), '42501', null, 'outra empresa não edita ficha alheia');

reset role;
select * from finish();
rollback;
