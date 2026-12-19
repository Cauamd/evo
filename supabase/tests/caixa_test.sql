-- F3 T10: caixa (abrir, venda entra sozinha, sangria, suprimento, estorno, fechar). Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(18);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000b1', 'dona-cx@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000b2', 'outra-cx@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b1", "role": "authenticated"}';
select public.create_company('Loja Caixa', null, null, array['customers', 'products', 'stock', 'sales', 'customer_history', 'cash']) as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Caneca', 'un', 3500) returning id as caneca \gset
select public.set_initial_stock(:'caneca', 20);

-- Venda sem caixa aberto não lança nada
select public.create_sale(:'empresa', jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'cash', 'amount_cents', 3500)))) ->> 'id' as venda0 \gset
select is((select count(*)::int from public.cash_entries where company_id = :'empresa'), 0, 'sem caixa aberto, nada é lançado');

select public.open_cash_session(:'empresa', 5000) as sessao \gset
select throws_ok(format($$ select public.open_cash_session(%L, 0) $$, :'empresa'), '22023', null, 'só um caixa aberto por vez');
select throws_ok(format($$ select public.open_cash_session(%L, -1) $$, :'empresa'), '22023', null, 'troco negativo não vale');

-- Vendas: dinheiro, pix e fiado (fiado não entra)
select public.create_sale(:'empresa', jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 2, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'cash', 'amount_cents', 7000)))) ->> 'id' as venda1 \gset
select public.create_sale(:'empresa', jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3500)))) ->> 'id' as venda2 \gset
select is((select count(*)::int from public.cash_entries where session_id = :'sessao'), 2, 'dinheiro e pix entraram no caixa');
select is(public.cash_expected(:'sessao'), 12000::bigint, 'esperado: 5000 de troco + 7000 em dinheiro (pix fica fora da gaveta)');

select public.cash_move(:'empresa', 'withdrawal', 2000, 'Levei para o banco');
select public.cash_move(:'empresa', 'deposit', 500, 'Troco extra');
select is(public.cash_expected(:'sessao'), 10500::bigint, 'sangria e suprimento mexem na gaveta');
select throws_ok(format($$ select public.cash_move(%L, 'withdrawal', 100, 'x') $$, :'empresa'), '22023', null, 'sangria exige motivo');
select throws_ok(format($$ select public.cash_move(%L, 'withdrawal', 0, 'sem valor') $$, :'empresa'), '22023', null, 'valor zero não vale');
-- Sangria não passa do dinheiro que tem na gaveta (R$ 105,00 agora)
select throws_ok(format($$ select public.cash_move(%L, 'withdrawal', 10501, 'Mais que a gaveta') $$, :'empresa'), '22023',
  'Só tem R$ 105,00 na gaveta. Não dá para tirar mais do que isso.', 'sangria maior que a gaveta é recusada');
select is(public.cash_expected(:'sessao'), 10500::bigint, 'a sangria recusada não mexeu na gaveta');

-- Cancelar a venda em dinheiro estorna no caixa
select public.cancel_sale(:'venda1', 'Cliente desistiu');
select is((select count(*)::int from public.cash_entries where session_id = :'sessao' and kind = 'refund'), 1, 'cancelamento gera estorno');
select is(public.cash_expected(:'sessao'), 3500::bigint, 'esperado cai com o estorno em dinheiro');

-- Fecha com contagem (teste = Deluxe, então a contagem vale)
select is((public.close_cash_session(:'empresa', 3000) ->> 'difference_cents')::int, -500, 'falta 5,00 na gaveta');
select throws_ok(format($$ select public.close_cash_session(%L, 0) $$, :'empresa'), '22023', null, 'não há mais caixa aberto');
select throws_ok(format($$ select public.cash_move(%L, 'deposit', 100, 'sem caixa') $$, :'empresa'), '22023', null, 'sem caixa aberto não mexe');

-- Isolamento
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b2", "role": "authenticated"}';
select is((select count(*)::int from public.cash_entries), 0, 'outra empresa não lê os lançamentos');
select throws_ok(format($$ select public.open_cash_session(%L, 0) $$, :'empresa'), '42501', null, 'outra empresa não abre caixa');

-- Plano sem caixa (Essencial) é barrado
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b1", "role": "authenticated"}';
reset role;
update public.subscriptions set trial_ends_at = (now() at time zone 'America/Sao_Paulo')::date - 1 where company_id = :'empresa';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b1", "role": "authenticated"}';
select throws_ok(format($$ select public.open_cash_session(%L, 0) $$, :'empresa'), '53400', null, 'Essencial não tem caixa');

select * from finish();
rollback;
