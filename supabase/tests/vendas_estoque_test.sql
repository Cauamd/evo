-- Fase 1: produtos, estoque, clientes e vendas. Isolamento A × B, perfis, módulos e as RPCs
-- create_sale, cancel_sale e adjust_stock. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select no_plan();

create function public.linhas_afetadas(p_sql text) returns int
language plpgsql as $$
declare n int;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end;
$$;

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'ana@teste.dev', now()),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'bruno@teste.dev', now()),
  ('cccccccc-0000-0000-0000-00000000000c', 'sara@teste.dev', now());

-- Ana (dona de A) e Bruno (dono de B).
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.create_company('Loja da Ana') as empresa_a \gset
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "bbbbbbbb-0000-0000-0000-00000000000b", "role": "authenticated"}';
select public.create_company('Loja do Bruno') as empresa_b \gset
reset role;

-- Sara entra em A como funcionária.
insert into public.company_members (company_id, user_id, role)
values (:'empresa_a', 'cccccccc-0000-0000-0000-00000000000c', 'staff');

select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity), 0,
  'toda tabela do schema public tem RLS ligado'
);

-- ---------------------------------------------------------------------------
-- Produtos e estoque (Ana, dona)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-00000000000a", "role": "authenticated"}';

insert into public.categories (company_id, name) values (:'empresa_a', 'Roupas');
select lives_ok(
  format($$ insert into public.products (id, company_id, name, price_cents, cost_cents, min_stock, category_id)
            values ('11111111-0000-0000-0000-000000000001', %L, 'Camiseta', 5990, 2500, 3,
                    (select id from public.categories where name = 'Roupas')) $$, :'empresa_a'),
  'dona cadastra produto'
);
insert into public.products (id, company_id, kind, name, price_cents, track_stock)
values ('11111111-0000-0000-0000-000000000002', :'empresa_a', 'service', 'Estampa', 2000, true);
insert into public.products (id, company_id, kind, name, price_cents, cost_cents)
values ('11111111-0000-0000-0000-000000000003', :'empresa_a', 'supply', 'Tinta', 0, 800);

select is((select track_stock from public.products where id = '11111111-0000-0000-0000-000000000002'), false,
  'serviço nunca controla estoque');
select is(public.set_initial_stock('11111111-0000-0000-0000-000000000001', 10), 10::numeric, 'saldo inicial de 10');
select is((select quantity from public.stock_levels where product_id = '11111111-0000-0000-0000-000000000001'),
  10::numeric, 'saldo vem dos movimentos');
select throws_ok($$ select public.set_initial_stock('11111111-0000-0000-0000-000000000001', 5) $$, '23514', null,
  'saldo inicial só uma vez');
select is((select cost_cents from public.product_costs(:'empresa_a') where product_id = '11111111-0000-0000-0000-000000000001'),
  2500::bigint, 'dona vê o custo');
select throws_ok($$ select public.adjust_stock('11111111-0000-0000-0000-000000000001', -1, 'adjustment') $$, '22023', null,
  'ajuste sem motivo é recusado');
select throws_ok($$ select public.adjust_stock('11111111-0000-0000-0000-000000000001', -1, 'adjustment', 'other', '') $$, '22023', null,
  'motivo "outro" exige explicação');
select is(public.adjust_stock('11111111-0000-0000-0000-000000000001', -1, 'adjustment', 'loss'), 9::numeric, 'ajuste por perda');
select is(public.adjust_stock('11111111-0000-0000-0000-000000000001', 3, 'entry'), 12::numeric, 'entrada manual');
select throws_ok($$ select public.adjust_stock('11111111-0000-0000-0000-000000000002', 1, 'entry') $$, '22023', null,
  'serviço não tem estoque');
select throws_ok($$ update public.stock_movements set quantity = 100 $$, '42501', null, 'movimento não se altera');
select throws_ok($$ delete from public.stock_movements $$, '42501', null, 'movimento não se apaga');
select throws_ok(
  format($$ insert into public.stock_movements (company_id, product_id, quantity, kind) values (%L, '11111111-0000-0000-0000-000000000001', 50, 'entry') $$, :'empresa_a'),
  '42501', null, 'cliente não grava movimento direto'
);

insert into public.customers (id, company_id, name, phone)
values ('22222222-0000-0000-0000-000000000001', :'empresa_a', 'Mariana Okada', '14999998888');
reset role;

-- ---------------------------------------------------------------------------
-- Funcionária: sem custo, sem ajuste, sem cadastro de produto; cadastra cliente e vende
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "cccccccc-0000-0000-0000-00000000000c", "role": "authenticated"}';
select is((select count(*)::int from public.products), 3, 'funcionária vê os produtos');
select throws_ok($$ select cost_cents from public.products $$, '42501', null, 'funcionária não lê custo');
select is((select count(*)::int from public.product_costs(:'empresa_a')), 0, 'product_costs vazio para funcionária');
select throws_ok(
  format($$ insert into public.products (company_id, name) values (%L, 'Boné') $$, :'empresa_a'),
  '42501', null, 'funcionária não cadastra produto'
);
select throws_ok($$ select public.adjust_stock('11111111-0000-0000-0000-000000000001', 5, 'entry') $$, '42501', null,
  'funcionária não mexe no estoque');
select lives_ok(
  format($$ insert into public.customers (company_id, name) values (%L, 'Rafael Lima') $$, :'empresa_a'),
  'funcionária cadastra cliente'
);
select throws_ok(format($$ select public.set_company_settings(%L, '{"stock_policy": "block"}') $$, :'empresa_a'), '42501', null,
  'funcionária não muda configurações');
reset role;

-- A funcionária pode dar desconto e mudar preço (permissão da T8; desligada por padrão).
-- F4 T2: as permissões agora são por funcionário (ADR 0030).
update public.company_members set permissions = jsonb_set(permissions, '{special,discount_prices}', 'true') where company_id = :'empresa_a' and role = 'staff';

-- ---------------------------------------------------------------------------
-- create_sale
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "cccccccc-0000-0000-0000-00000000000c", "role": "authenticated"}';

select throws_ok(
  format($$ select public.create_sale(%L, '{"items": [{"product_id": "11111111-0000-0000-0000-000000000001", "quantity": 2, "unit_price_cents": 5990}], "discount_cents": 500, "payments": [{"method": "pix", "amount_cents": 100}]}') $$, :'empresa_a'),
  '23514', null, 'pagamentos precisam fechar o total'
);
select is(
  (public.create_sale(:'empresa_a', '{"id": "33333333-0000-0000-0000-000000000001", "customer_id": "22222222-0000-0000-0000-000000000001", "discount_cents": 500, "items": [{"product_id": "11111111-0000-0000-0000-000000000001", "quantity": 2, "unit_price_cents": 5990}, {"product_id": "11111111-0000-0000-0000-000000000002", "quantity": 1, "unit_price_cents": 2000, "discount_cents": 200}], "payments": [{"method": "cash", "amount_cents": 5000, "received_cents": 6000}, {"method": "card", "amount_cents": 8280}]}') ->> 'number'),
  '1', 'funcionária registra a venda nº 1 (pagamento misto)'
);
select is((select total_cents from public.sales where id = '33333333-0000-0000-0000-000000000001'), 13280::bigint,
  'total = itens - descontos + acréscimos');
select is((select quantity from public.stock_levels where product_id = '11111111-0000-0000-0000-000000000001'), 10::numeric,
  'venda baixa o estoque');
select is((select count(*)::int from public.stock_movements where ref_id = '33333333-0000-0000-0000-000000000001'), 1,
  'serviço não gera movimento');
select is(
  public.create_sale(:'empresa_a', '{"id": "33333333-0000-0000-0000-000000000001", "items": [{"product_id": "11111111-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 5990}], "payments": [{"method": "pix", "amount_cents": 5990}]}') ->> 'duplicate',
  'true', 'mesmo id devolve a venda já gravada (idempotência)'
);
select is((select count(*)::int from public.sales), 1, 'reenvio não duplica');
select throws_ok(
  format($$ select public.create_sale(%L, '{"items": [{"product_id": "11111111-0000-0000-0000-000000000003", "quantity": 1, "unit_price_cents": 100}], "payments": [{"method": "pix", "amount_cents": 100}]}') $$, :'empresa_a'),
  '22023', null, 'insumo não se vende'
);
select throws_ok(
  format($$ select public.create_sale(%L, '{"items": [{"product_id": "11111111-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 5990}], "payments": [{"method": "store_credit", "amount_cents": 5990, "due_date": "2027-01-10"}]}') $$, :'empresa_a'),
  '22023', null, 'fiado sem cliente é recusado'
);
select is(
  (public.create_sale(:'empresa_a', '{"items": [{"product_id": "11111111-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 5990}], "payments": [{"method": "pix", "amount_cents": 5990}]}') ->> 'number'),
  '2', 'venda que falhou não deixa buraco na numeração'
);
select is(
  jsonb_array_length(public.create_sale(:'empresa_a', '{"items": [{"product_id": "11111111-0000-0000-0000-000000000001", "quantity": 20, "unit_price_cents": 100}], "payments": [{"method": "pix", "amount_cents": 2000}]}') -> 'warnings'),
  1, 'padrão é avisar quando falta saldo'
);
select is((select quantity from public.stock_levels where product_id = '11111111-0000-0000-0000-000000000001'), -11::numeric,
  'com aviso, a venda passa e o saldo fica negativo');
select throws_ok($$ select public.cancel_sale('33333333-0000-0000-0000-000000000001', 'erro') $$, '42501', null,
  'funcionária não cancela sem permissão');
select is((select count(*)::int from public.sale_costs(:'empresa_a', array['33333333-0000-0000-0000-000000000001'::uuid])), 0,
  'funcionária não vê o custo da venda');
select throws_ok($$ select unit_cost_cents from public.sale_items $$, '42501', null, 'funcionária não lê custo do item');
select throws_ok($$ update public.sales set total_cents = 1 $$, '42501', null, 'venda não se altera direto');
select throws_ok($$ delete from public.sales $$, '42501', null, 'venda não se apaga');
reset role;

-- ---------------------------------------------------------------------------
-- Dona: bloqueio, cancelamento, permissões, indicadores
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok(format($$ select public.set_company_settings(%L, '{"stock_policy": "block"}') $$, :'empresa_a'),
  'dona escolhe bloquear venda sem saldo');
select throws_ok(
  format($$ select public.create_sale(%L, '{"items": [{"product_id": "11111111-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 5990}], "payments": [{"method": "pix", "amount_cents": 5990}]}') $$, :'empresa_a'),
  '23514', null, 'com bloqueio, venda sem saldo é recusada'
);
select is((select count(*)::int from public.sales), 3, 'venda bloqueada não grava nada');

select is((select cost_cents from public.sale_costs(:'empresa_a', array['33333333-0000-0000-0000-000000000001'::uuid])),
  5000::bigint, 'custo da venda guardado no momento (2 × 2500)');
update public.products set cost_cents = 9999 where id = '11111111-0000-0000-0000-000000000001';
select is((select cost_cents from public.sale_costs(:'empresa_a', array['33333333-0000-0000-0000-000000000001'::uuid])),
  5000::bigint, 'mudar o custo do produto não muda o custo da venda antiga');

select throws_ok($$ select public.cancel_sale('33333333-0000-0000-0000-000000000001', '') $$, '22023', null,
  'cancelar exige motivo');
select lives_ok($$ select public.cancel_sale('33333333-0000-0000-0000-000000000001', 'Cliente desistiu') $$,
  'dona cancela com motivo');
select is((select quantity from public.stock_levels where product_id = '11111111-0000-0000-0000-000000000001'), -9::numeric,
  'cancelamento devolve o estoque');
select is((select status from public.sales where id = '33333333-0000-0000-0000-000000000001'), 'canceled',
  'venda fica cancelada, não some');
select throws_ok($$ select public.cancel_sale('33333333-0000-0000-0000-000000000001', 'De novo') $$, '23514', null,
  'não cancela duas vezes');

select lives_ok(format($$ select public.set_company_settings(%L, '{"permissions": {"cancel_sales": true}}') $$, :'empresa_a'),
  'dona libera cancelamento para funcionário');
select is((select settings ->> 'stock_policy' from public.companies where id = :'empresa_a'), 'block',
  'mudar permissão não apaga a política de estoque');
select throws_ok(format($$ select public.set_company_settings(%L, '{"permissions": {"apagar_tudo": true}}') $$, :'empresa_a'),
  '22023', null, 'permissão desconhecida é recusada');

select public.create_sale(:'empresa_a', '{"customer_id": "22222222-0000-0000-0000-000000000001", "items": [{"product_id": "11111111-0000-0000-0000-000000000002", "quantity": 1, "unit_price_cents": 3000}], "payments": [{"method": "pix", "amount_cents": 3000}]}');
select is(
  (select row(purchases, total_cents, avg_ticket_cents)::text from public.customer_stats(:'empresa_a', '22222222-0000-0000-0000-000000000001')),
  '(1,3000,3000)', 'indicadores do cliente contam só vendas confirmadas'
);
select throws_ok($$ delete from public.customers where id = '22222222-0000-0000-0000-000000000001' $$, '23503', null,
  'cliente com venda não se apaga (inativa)');
select lives_ok($$ update public.customers set active = false where id = '22222222-0000-0000-0000-000000000001' $$,
  'cliente com venda pode ser inativado');
select throws_ok($$ delete from public.products where id = '11111111-0000-0000-0000-000000000001' $$, '23503', null,
  'produto com movimento não se apaga');
reset role;

-- Funcionária com permissão cancela.
set local role authenticated;
set local request.jwt.claims = '{"sub": "cccccccc-0000-0000-0000-00000000000c", "role": "authenticated"}';
select lives_ok($$ select public.cancel_sale((select id from public.sales where number = 2), 'Troca') $$,
  'funcionária com permissão cancela');
reset role;

-- ---------------------------------------------------------------------------
-- Bruno (outra empresa) não vê nem mexe em nada de A
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "bbbbbbbb-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is((select count(*)::int from public.products), 0, 'B não vê produtos de A');
select is((select count(*)::int from public.categories), 0, 'B não vê categorias de A');
select is((select count(*)::int from public.stock_levels), 0, 'B não vê saldo de A');
select is((select count(*)::int from public.stock_movements), 0, 'B não vê movimentos de A');
select is((select count(*)::int from public.customers), 0, 'B não vê clientes de A');
select is((select count(*)::int from public.sales), 0, 'B não vê vendas de A');
select is((select count(*)::int from public.sale_items), 0, 'B não vê itens de A');
select is((select count(*)::int from public.sale_payments), 0, 'B não vê pagamentos de A');
select is((select count(*)::int from public.product_costs(:'empresa_a')), 0, 'B não vê custos de A');
select is((select count(*)::int from public.customer_stats(:'empresa_a')), 0, 'B não vê indicadores de A');
select is((select count(*)::int from public.sale_costs(:'empresa_a', array(select id from public.sales))), 0, 'B não vê custo de venda de A');
select throws_ok(
  format($$ insert into public.products (company_id, name) values (%L, 'Invasão') $$, :'empresa_a'),
  '42501', null, 'B não cadastra produto em A'
);
select throws_ok(
  format($$ insert into public.customers (company_id, name) values (%L, 'Invasão') $$, :'empresa_a'),
  '42501', null, 'B não cadastra cliente em A'
);
select is(public.linhas_afetadas(format($$ update public.products set price_cents = 1 where company_id = %L $$, :'empresa_a')),
  0, 'B não altera produto de A');
select is(public.linhas_afetadas(format($$ update public.customers set name = 'X' where company_id = %L $$, :'empresa_a')),
  0, 'B não altera cliente de A');
select throws_ok($$ select public.adjust_stock('11111111-0000-0000-0000-000000000001', 100, 'entry') $$, '42501', null,
  'B não mexe no estoque de A');
select throws_ok(
  format($$ select public.create_sale(%L, '{"items": [{"product_id": "11111111-0000-0000-0000-000000000002", "quantity": 1, "unit_price_cents": 1}], "payments": [{"method": "pix", "amount_cents": 1}]}') $$, :'empresa_a'),
  '42501', null, 'B não vende em A'
);
select throws_ok(
  format($$ select public.create_sale(%L, '{"items": [{"product_id": "11111111-0000-0000-0000-000000000002", "quantity": 1, "unit_price_cents": 1}], "payments": [{"method": "pix", "amount_cents": 1}]}') $$, :'empresa_b'),
  '23503', null, 'B não vende produto de A na própria empresa'
);
select throws_ok($$ select public.cancel_sale('33333333-0000-0000-0000-000000000001', 'Invasão') $$, '42501', null,
  'B não cancela venda de A');
select throws_ok($$ select public.set_initial_stock('11111111-0000-0000-0000-000000000001', 5) $$, '42501', null,
  'B não lança saldo inicial em A');
reset role;

-- ---------------------------------------------------------------------------
-- Módulo desligado esconde e bloqueia
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-00000000000a", "role": "authenticated"}';
select public.set_company_module(:'empresa_a', 'customer_history', false);
select is((select count(*)::int from public.customer_stats(:'empresa_a')), 0, 'Histórico desligado: sem indicadores');
select public.set_company_module(:'empresa_a', 'sales', false);
select is((select count(*)::int from public.sales), 0, 'Vendas desligado: lista some');
select throws_ok(
  format($$ select public.create_sale(%L, '{"items": [{"product_id": "11111111-0000-0000-0000-000000000002", "quantity": 1, "unit_price_cents": 1}], "payments": [{"method": "pix", "amount_cents": 1}]}') $$, :'empresa_a'),
  '42501', null, 'Vendas desligado: não vende'
);
select public.set_company_module(:'empresa_a', 'stock', false);
select is((select count(*)::int from public.stock_movements), 0, 'Estoque desligado: histórico some');
select throws_ok($$ select public.adjust_stock('11111111-0000-0000-0000-000000000001', 1, 'entry') $$, '42501', null,
  'Estoque desligado: não ajusta');
select public.set_company_module(:'empresa_a', 'sales', true);
select is((select count(*)::int from public.sales), 4, 'religar Vendas traz os dados de volta');
reset role;

select * from finish();
rollback;
