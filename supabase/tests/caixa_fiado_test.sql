-- T2 (correções da vistoria): fiado recebido entra no caixa e é estornado no cancelamento.
-- Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000b3', 'dona-cxf@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b3", "role": "authenticated"}';
select public.create_company('Loja Caixa Fiado', null, null, array['customers', 'products', 'stock', 'sales', 'customer_history', 'cash']) as empresa \gset
insert into public.customers (company_id, name) values (:'empresa', 'Joana Fiado') returning id as joana \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Caneca', 'un', 3500) returning id as caneca \gset
select public.set_initial_stock(:'caneca', 20);

-- Fiado de R$ 70,00 feito com o caixa fechado
select public.create_sale(:'empresa', jsonb_build_object('customer_id', :'joana',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 2, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'store_credit', 'amount_cents', 7000, 'due_date', '2027-01-10')))) ->> 'id' as venda \gset
select id as fiado from public.sale_payments where sale_id = :'venda' \gset

-- Recebimento com o caixa fechado não lança nada
select public.receive_payment(:'fiado', 1000, 'cash');
select is((select count(*)::int from public.cash_entries where company_id = :'empresa'), 0, 'caixa fechado: recebimento do fiado não lança');

select public.open_cash_session(:'empresa', 5000) as sessao \gset
select is(public.cash_expected(:'sessao'), 5000::bigint, 'esperado começa no troco inicial');

-- Fiado de R$ 50 em dinheiro: o esperado sobe R$ 50
select public.receive_payment(:'fiado', 5000, 'cash');
select is((select count(*)::int from public.cash_entries where session_id = :'sessao' and kind = 'receivable'), 1, 'recebimento vira lançamento "receivable"');
select is(public.cash_expected(:'sessao'), 10000::bigint, 'fiado recebido em dinheiro sobe o esperado em R$ 50');

-- Fiado recebido em Pix entra no caixa mas não na gaveta
select public.receive_payment(:'fiado', 1000, 'pix');
select is(public.cash_expected(:'sessao'), 10000::bigint, 'fiado em Pix não mexe na gaveta');
select is((select sum(amount_cents)::int from public.cash_entries where session_id = :'sessao' and kind = 'receivable' and method = 'pix'), 1000, 'fiado em Pix aparece no caixa');

-- Cancelar a venda estorna o que foi recebido do fiado dentro do caixa
select public.cancel_sale(:'venda', 'Cliente devolveu');
select is((select sum(amount_cents)::int from public.cash_entries where session_id = :'sessao' and kind = 'refund' and method = 'cash'), 5000, 'estorno em dinheiro do fiado recebido');
select is(public.cash_expected(:'sessao'), 5000::bigint, 'esperado volta ao troco inicial depois do cancelamento');

reset role;
select * from finish();
rollback;
