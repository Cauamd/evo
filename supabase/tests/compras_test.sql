-- F2 T1: fornecedores, compras, custo médio e o que repor. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000d1', 'dona-compra@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000d2', 'func-compra@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000d3', 'outra-compra@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d1", "role": "authenticated"}';
select public.create_company('Loja Compra') as empresa \gset
select public.set_company_module(:'empresa', 'purchases', true);
insert into public.suppliers (company_id, name, phone) values (:'empresa', 'Atacado Bom', '14991121573') returning id as forn \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents, min_stock)
values (:'empresa', 'product', 'Caneca', 'un', 3500, 1000, 5) returning id as caneca \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents, min_stock)
values (:'empresa', 'product', 'Boné', 'un', 4500, 2000, 4) returning id as bone \gset
select public.set_initial_stock(:'caneca', 10);
select public.set_initial_stock(:'bone', 1);

-- O que repor: boné (1 < 4) com sugestão 2×4−1 = 7; caneca (10 ≥ 5) fica de fora
select is((select count(*)::int from public.restock_list(:'empresa')), 1, 'só o que está no mínimo ou abaixo');
select is((select suggested from public.restock_list(:'empresa') where product_id = :'bone'), 7::numeric,
  'sugestão = 2 × mínimo − saldo');

-- Compra registrada sem receber: estoque não muda
select public.create_purchase(:'empresa', jsonb_build_object(
  'supplier_id', :'forn', 'payment_method', 'Pix',
  'items', jsonb_build_array(
    jsonb_build_object('product_id', :'caneca', 'quantity', 10, 'unit_cost_cents', 1600),
    jsonb_build_object('description', 'Frete', 'quantity', 1, 'unit_cost_cents', 1500)))) as compra1 \gset
select is((select total_cents from public.purchases where id = :'compra1'), 17500::bigint, 'total soma os itens');
select is((select number from public.purchases where id = :'compra1'), 1::bigint, 'compra numerada');
select is((select quantity from public.stock_levels where product_id = :'caneca'), 10::numeric, 'sem receber, estoque igual');

-- Receber com custo médio: (10×1000 + 10×1600) / 20 = 1300
select lives_ok(format($$ select public.receive_purchase(%L, true) $$, :'compra1'), 'recebe a compra');
select is((select quantity from public.stock_levels where product_id = :'caneca'), 20::numeric, 'entrada no estoque');
select is((select cost_cents from public.product_costs(:'empresa') where product_id = :'caneca'), 1300::bigint, 'custo médio ponderado');
select throws_ok(format($$ select public.receive_purchase(%L, true) $$, :'compra1'), '23514', null, 'não recebe duas vezes');

-- Compra já recebida, sem atualizar custo, do boné
select public.create_purchase(:'empresa', jsonb_build_object(
  'receive', true, 'update_cost', false, 'paid', true,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'bone', 'quantity', 6, 'unit_cost_cents', 2600)))) as compra2 \gset
select is((select quantity from public.stock_levels where product_id = :'bone'), 7::numeric, 'compra recebida na hora');
select is((select cost_cents from public.product_costs(:'empresa') where product_id = :'bone'), 2000::bigint, 'sem atualizar custo, custo igual');
select ok((select paid_at is not null from public.purchases where id = :'compra2'), 'já marcada paga');
select is((select count(*)::int from public.restock_list(:'empresa')), 0, 'repor esvazia depois da compra');

-- Saldo igual ao mínimo também entra (regra 11, a mesma de "está acabando"): 3 un. com mínimo 3 → sugestão 2×3−3 = 3
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents, min_stock)
values (:'empresa', 'product', 'Ecobag', 'un', 1800, 600, 3) returning id as ecobag \gset
select public.set_initial_stock(:'ecobag', 3);
select is((select count(*)::int from public.restock_list(:'empresa')), 1, 'saldo igual ao mínimo entra em o que repor');
select is((select suggested from public.restock_list(:'empresa') where product_id = :'ecobag'), 3::numeric, 'sugestão com saldo igual ao mínimo');
select is((select kind || '/' || ref_type from public.stock_movements where ref_id = :'compra2'), 'purchase/purchase',
  'movimento ligado à compra');

-- Reenvio com o mesmo id não duplica
select is(public.create_purchase(:'empresa', jsonb_build_object('id', :'compra2',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'bone', 'quantity', 6, 'unit_cost_cents', 2600))))::text,
  :'compra2', 'reenvio devolve a mesma compra');

-- Cancelar estorna
select throws_ok(format($$ select public.cancel_purchase(%L, '') $$, :'compra2'), '22023', null, 'motivo obrigatório');
select lives_ok(format($$ select public.cancel_purchase(%L, 'veio errado') $$, :'compra2'), 'cancela a compra');
select is((select quantity from public.stock_levels where product_id = :'bone'), 1::numeric, 'cancelar estorna o estoque');

-- Funcionário sem ver custo não vê compras nem registra
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000d2', 'staff');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d2", "role": "authenticated"}';
select is((select count(*)::int from public.purchases), 0, 'funcionário sem ver custo não lê compras');
select is((select count(*)::int from public.suppliers), 1, 'mas lê fornecedores');
select throws_ok(format($$ select public.create_purchase(%L, '{"items": [{"description": "x", "quantity": 1, "unit_cost_cents": 1}]}') $$, :'empresa'),
  '42501', null, 'funcionário sem ver custo não registra compra');

-- Outra empresa não vê nada
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d3", "role": "authenticated"}';
select is((select count(*)::int from public.suppliers) + (select count(*)::int from public.purchases)
          + (select count(*)::int from public.purchase_items), 0, 'outra empresa não vê fornecedores nem compras');

reset role;
select * from finish();
rollback;
