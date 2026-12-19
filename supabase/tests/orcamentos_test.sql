-- F3 T6 a T8: orçamentos, link público, aprovação e conversão em venda. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(27);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000e1', 'dona-orc@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000e2', 'outra-orc@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e1", "role": "authenticated"}';
select public.create_company('Loja Orcamento', null, null, array['customers', 'products', 'stock', 'sales', 'customer_history', 'quotes']) as empresa \gset
insert into public.customers (company_id, name) values (:'empresa', 'Maria Souza') returning id as maria \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Caneca', 'un', 3500) returning id as caneca \gset
select public.set_initial_stock(:'caneca', 10);

select public.save_quote(:'empresa', jsonb_build_object('customer_id', :'maria', 'send', true,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 2, 'unit_price_cents', 3500)))) ->> 'public_code' as codigo \gset
select public.save_quote(:'empresa', jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 3500)))) as rascunho \gset

select is((select count(*)::int from public.quotes where company_id = :'empresa'), 2, 'dois orçamentos');
select is((select number from public.quotes where public_code = :'codigo'), 1::bigint, 'numeração começa em 1');
select is((select total_cents from public.quotes where public_code = :'codigo'), 7000::bigint, 'total calculado no banco');
select is((select valid_until from public.quotes where public_code = :'codigo'), ((now() at time zone 'America/Sao_Paulo')::date + 7), 'validade padrão de 7 dias');
select throws_ok(format($$ select public.save_quote(%L, '{"items": []}') $$, :'empresa'), '22023', null, 'sem itens não grava');

-- Link público (anônimo): só primeiro nome, sem rascunho
reset role;
set local role anon;
select is(public.public_quote(:'codigo') ->> 'customer_first_name', 'Maria', 'só o primeiro nome');
select is(jsonb_array_length(public.public_quote(:'codigo') -> 'items'), 1, 'itens aparecem');
select ok(public.public_quote('x') is null, 'código curto não acha nada');
select ok(public.public_quote(repeat('a', 64)) is null, 'código errado não acha nada');
select throws_ok($$ select count(*) from public.quotes $$, '42501', null, 'anônimo não lê a tabela');
select is(public.decide_quote(:'codigo', true) ->> 'status', 'approved', 'cliente aprova');
select is(public.decide_quote(:'codigo', true) ->> 'status', 'approved', 'repetir aprovação é inofensivo');
select throws_ok(format($$ select public.decide_quote(%L, false) $$, :'codigo'), '22023', null, 'não troca de ideia depois');

-- Dono converte; idempotente
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e1", "role": "authenticated"}';
select id as qid from public.quotes where public_code = :'codigo' \gset
select is(public.convert_quote_to_sale(:'qid', '[{"method": "pix", "amount_cents": 7000}]') ->> 'duplicate', 'false', 'primeira conversão cria a venda');
select is((select count(*)::int from public.sales where company_id = :'empresa'), 1, 'uma venda');
select is((select quantity from public.stock_levels where product_id = :'caneca'), 8::numeric, 'estoque baixou');
select is(public.convert_quote_to_sale(:'qid', '[{"method": "pix", "amount_cents": 7000}]') ->> 'duplicate', 'true', 'segunda conversão é idempotente');
select is((select count(*)::int from public.sales where company_id = :'empresa'), 1, 'continua uma venda');
select is((select status from public.quotes where id = :'qid'), 'paid', 'orçamento pago');

-- Cancelar pela loja: situação "Cancelado" (não "Recusado"), vai para a auditoria e o link avisa o cliente (decisão D3)
select public.save_quote(:'empresa', jsonb_build_object('send', true,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 3500)))) as cancelavel \gset
select id as cid, public_code as ccodigo from public.quotes where id = (:'cancelavel'::jsonb ->> 'id')::uuid \gset
select lives_ok(format($$ select public.decline_quote_internal(%L) $$, :'cid'), 'loja cancela o orçamento');
select is((select status from public.quotes where id = :'cid'), 'canceled', 'situação própria "canceled"');
select is((select count(*)::int from public.audit_logs where company_id = :'empresa' and action = 'quote_canceled'), 1, 'cancelamento na auditoria');
reset role;
set local role anon;
select throws_ok(format($$ select public.decide_quote(%L, true) $$, :'ccodigo'), '22023', 'Este orçamento foi cancelado pela loja.', 'cliente não aprova orçamento cancelado');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e1", "role": "authenticated"}';

-- Vencido não aprova nem converte
reset role;
update public.quotes set valid_until = (now() at time zone 'America/Sao_Paulo')::date - 1, status = 'sent' where id = (:'rascunho'::jsonb ->> 'id')::uuid;
select public_code as venc from public.quotes where id = (:'rascunho'::jsonb ->> 'id')::uuid \gset
set local role anon;
select throws_ok(format($$ select public.decide_quote(%L, true) $$, :'venc'), '22023', null, 'vencido não aprova');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e1", "role": "authenticated"}';
select throws_ok(format($$ select public.convert_quote_to_sale(%L, '[{"method": "pix", "amount_cents": 3500}]') $$, (:'rascunho'::jsonb ->> 'id')), '22023', null, 'vencido não converte');

-- Outra empresa
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e2", "role": "authenticated"}';
select is((select count(*)::int from public.quotes), 0, 'outra empresa não lê os orçamentos');
select throws_ok(format($$ select public.convert_quote_to_sale(%L, '[]') $$, :'qid'), '42501', null, 'outra empresa não converte');

select * from finish();
rollback;
