-- F2 T4: Resumo de vendas, Resumo de compras e Dashboard batem com a soma de dados conhecidos. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(36);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000f1', 'dona-resumo@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000f2', 'func-resumo@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000f3', 'outra-resumo@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f1", "role": "authenticated"}';
select public.create_company('Loja Resumo') as empresa \gset
select public.set_company_module(:'empresa', 'reports', true);
select public.set_company_module(:'empresa', 'dashboard', true);
select public.set_company_module(:'empresa', 'purchases', true);

insert into public.suppliers (company_id, name) values (:'empresa', 'Atacado A') returning id as forn_a \gset
insert into public.suppliers (company_id, name) values (:'empresa', 'Atacado B') returning id as forn_b \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents, min_stock)
values (:'empresa', 'product', 'Caneca', 'un', 3500, 1000, 5) returning id as caneca \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents)
values (:'empresa', 'product', 'Boné', 'un', 4500, 2000) returning id as bone \gset
insert into public.customers (company_id, name) values (:'empresa', 'Maria Souza') returning id as maria \gset
select public.set_initial_stock(:'caneca', 30);
select public.set_initial_stock(:'bone', 30);

-- Novembro/2026: S1 pix 7000 (custo 2000), S2 dinheiro 4500 (custo 2000), S3 fiado 7000 (custo 2000), S5 cancelada
select public.create_sale(:'empresa', jsonb_build_object('sold_at', '2026-11-10T15:00:00-03:00',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 2, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 7000)))) ->> 'id' as s1 \gset
select public.create_sale(:'empresa', jsonb_build_object('sold_at', '2026-11-10T18:00:00-03:00',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'bone', 'quantity', 1, 'unit_price_cents', 4500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'cash', 'amount_cents', 4500)))) ->> 'id' as s2 \gset
select public.create_sale(:'empresa', jsonb_build_object('sold_at', '2026-11-20T12:00:00-03:00', 'customer_id', :'maria',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 2, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'store_credit', 'amount_cents', 7000, 'due_date', '2026-12-20')))) ->> 'id' as s3 \gset
select id as fiado from public.sale_payments where sale_id = :'s3' \gset
select public.create_sale(:'empresa', jsonb_build_object('sold_at', '2026-11-22T12:00:00-03:00',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3500)))) ->> 'id' as s5 \gset
select public.cancel_sale(:'s5', 'Cliente desistiu');
-- Outubro/2026: S4 pix 3500 (custo 1000)
select public.create_sale(:'empresa', jsonb_build_object('sold_at', '2026-10-15T12:00:00-03:00',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3500)))) ->> 'id' as s4 \gset
-- Fiado: recebe 2500 em 25/11
-- create_sale agora joga para hoje a venda com mais de 7 dias; aqui voltamos a data como superusuário.
reset role;
update public.sales set sold_at = '2026-11-10T15:00:00-03:00' where id = :'s1';
update public.sales set sold_at = '2026-11-10T18:00:00-03:00' where id = :'s2';
update public.sales set sold_at = '2026-11-20T12:00:00-03:00' where id = :'s3';
update public.sales set sold_at = '2026-11-22T12:00:00-03:00' where id = :'s5';
update public.sales set sold_at = '2026-10-15T12:00:00-03:00' where id = :'s4';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f1", "role": "authenticated"}';
select public.receive_payment(:'fiado', 2500, 'pix', '2026-11-25T12:00:00-03:00');

-- Compras: P1 5/11 (A, 16000, em aberto), P2 15/11 (B, 15600, paga), P3 20/10 (A, 5000), P4 18/11 cancelada
select public.create_purchase(:'empresa', jsonb_build_object('supplier_id', :'forn_a', 'purchased_at', '2026-11-05',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 10, 'unit_cost_cents', 1600)))) as p1 \gset
select public.create_purchase(:'empresa', jsonb_build_object('supplier_id', :'forn_b', 'purchased_at', '2026-11-15', 'paid', true,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'bone', 'quantity', 6, 'unit_cost_cents', 2600)))) as p2 \gset
select public.create_purchase(:'empresa', jsonb_build_object('supplier_id', :'forn_a', 'purchased_at', '2026-10-20',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_cost_cents', 5000)))) as p3 \gset
select public.create_purchase(:'empresa', jsonb_build_object('supplier_id', :'forn_a', 'purchased_at', '2026-11-18',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_cost_cents', 3000)))) as p4 \gset
select public.cancel_purchase(:'p4', 'Erro de digitação');

select public.sales_summary(:'empresa', '2026-11-01', '2026-11-30', 'day') as nov \gset
select public.purchases_summary(:'empresa', '2026-11-01', '2026-11-30', 'day') as cnov \gset

-- Vendas de novembro
select is((:'nov'::jsonb ->> 'total_cents')::bigint, 18500::bigint, 'faturamento = 7000 + 4500 + 7000');
select is((:'nov'::jsonb ->> 'count')::int, 3, 'três vendas confirmadas');
select is((:'nov'::jsonb ->> 'canceled_count')::int, 1, 'cancelada só conta, não soma');
select is((:'nov'::jsonb ->> 'average_cents')::bigint, 6167::bigint, 'ticket médio arredondado');
select is((:'nov'::jsonb ->> 'upfront_cents')::bigint, 11500::bigint, 'à vista: pix + dinheiro');
select is((:'nov'::jsonb ->> 'fiado_received_cents')::bigint, 2500::bigint, 'fiado recebido no período');
select is((:'nov'::jsonb ->> 'received_cents')::bigint, 14000::bigint, 'entrou = à vista + fiado recebido');
select is((:'nov'::jsonb ->> 'fiado_open_cents')::bigint, 4500::bigint, 'fiado ainda em aberto');
select is((:'nov'::jsonb ->> 'cost_cents')::bigint, 6000::bigint, 'custo dos itens vendidos');
select is((:'nov'::jsonb ->> 'profit_cents')::bigint, 12500::bigint, 'lucro = faturamento − custo');

-- Os números batem com a soma direta das tabelas
select is((:'nov'::jsonb ->> 'total_cents')::bigint,
  (select sum(total_cents)::bigint from public.sales where status = 'confirmed' and sold_at >= '2026-11-01T00:00:00-03:00' and sold_at < '2026-12-01T00:00:00-03:00'),
  'total do resumo = soma das vendas');
select is((select sum((m ->> 'amount_cents')::bigint)::bigint from jsonb_array_elements(:'nov'::jsonb -> 'by_method') m), 18500::bigint,
  'formas de pagamento somam o faturamento');
select is((select (m ->> 'amount_cents')::bigint from jsonb_array_elements(:'nov'::jsonb -> 'by_method') m where m ->> 'method' = 'pix'), 7000::bigint, 'pix = 7000');
select is((select sum((m ->> 'total_cents')::bigint)::bigint from jsonb_array_elements(:'nov'::jsonb -> 'by_period') m), 18500::bigint,
  'dias somam o faturamento');
select is(jsonb_array_length(:'nov'::jsonb -> 'by_period'), 2, 'dois dias com venda (10 e 20)');
select is((select (m ->> 'total_cents')::bigint from jsonb_array_elements(:'nov'::jsonb -> 'by_period') m where m ->> 'period' = '2026-11-10'), 11500::bigint, 'dia 10 = 7000 + 4500');
select is((:'nov'::jsonb -> 'top_products' -> 0 ->> 'name'), 'Caneca', 'mais vendido: Caneca (4 un.)');
select is((:'nov'::jsonb -> 'top_products' -> 0 ->> 'quantity')::numeric, 4::numeric, 'quantidade da Caneca');

-- Período maior: outubro + novembro por mês
select is((public.sales_summary(:'empresa', '2026-10-01', '2026-11-30', 'month') ->> 'total_cents')::bigint, 22000::bigint, 'out + nov = 22000');
select is(jsonb_array_length(public.sales_summary(:'empresa', '2026-10-01', '2026-11-30', 'month') -> 'by_period'), 2, 'agrupa por mês');
select throws_ok($$ select public.sales_summary(null, '2026-11-30', '2026-11-01') $$, '42501', null, 'empresa inválida');
select throws_ok(format($$ select public.sales_summary(%L, '2026-11-30', '2026-11-01') $$, :'empresa'), '22023', null, 'período invertido é recusado');

-- Compras de novembro
select is((:'cnov'::jsonb ->> 'total_cents')::bigint, 31600::bigint, 'compras = 16000 + 15600');
select is((:'cnov'::jsonb ->> 'paid_cents')::bigint, 15600::bigint, 'pagas');
select is((:'cnov'::jsonb ->> 'open_cents')::bigint, 16000::bigint, 'a pagar');
select is((:'cnov'::jsonb ->> 'canceled_count')::int, 1, 'cancelada fora da soma');
select is((select (x ->> 'total_cents')::bigint from jsonb_array_elements(:'cnov'::jsonb -> 'by_supplier') x where x ->> 'name' = 'Atacado A'), 16000::bigint, 'por fornecedor');

-- Dashboard: mesmo total do Resumo
select public.dashboard_metrics(:'empresa', 2026, 11) as dash \gset
select is((:'dash'::jsonb ->> 'month_total_cents')::bigint, (:'nov'::jsonb ->> 'total_cents')::bigint, 'dashboard = resumo do mês');
select is((:'dash'::jsonb ->> 'prev_total_cents')::bigint, 3500::bigint, 'mês anterior (outubro)');
select is((:'dash'::jsonb ->> 'year_total_cents')::bigint, 22000::bigint, 'ano = out + nov');
select is((select sum(v::bigint)::bigint from jsonb_array_elements_text(:'dash'::jsonb -> 'year_by_month') v), 22000::bigint, 'meses somam o ano');
select is((:'dash'::jsonb ->> 'receivable_cents')::bigint, 4500::bigint, 'a receber no dashboard');
select is((:'dash'::jsonb ->> 'payable_cents')::bigint, 21000::bigint, 'a pagar no dashboard (16000 + 5000 em aberto)');

-- Funcionário sem permissão de custo: sem lucro, sem compras
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000f2', 'staff');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f2", "role": "authenticated"}';
select ok((public.sales_summary(:'empresa', '2026-11-01', '2026-11-30') -> 'profit_cents') = 'null'::jsonb, 'sem see_costs não vê lucro');
select throws_ok(format($$ select public.purchases_summary(%L, '2026-11-01', '2026-11-30') $$, :'empresa'), '42501', null, 'sem see_costs não vê compras');

-- Outra empresa não enxerga
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f3", "role": "authenticated"}';
select throws_ok(format($$ select public.dashboard_metrics(%L, 2026, 11) $$, :'empresa'), '42501', null, 'isolamento entre empresas');

select * from finish();
rollback;
