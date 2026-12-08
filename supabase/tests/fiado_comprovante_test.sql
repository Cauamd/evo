-- F2 T2: fiado (recebimento parcial e total) e comprovante público. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(25);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000e1', 'dona-fiado@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000e2', 'outra-fiado@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e1", "role": "authenticated"}';
select public.create_company('Loja Fiado') as empresa \gset
insert into public.customers (company_id, name, phone) values (:'empresa', 'Maria Aparecida Souza', '14991121573') returning id as maria \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents)
values (:'empresa', 'product', 'Caneca', 'un', 3500, 1000) returning id as caneca \gset
select public.set_initial_stock(:'caneca', 20);

-- Venda fiado de R$ 70,00 (2 canecas), vence em 2027-01-10
select public.create_sale(:'empresa', jsonb_build_object(
  'customer_id', :'maria',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 2, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'store_credit', 'amount_cents', 7000, 'due_date', '2027-01-10'))
)) ->> 'id' as venda \gset
select id as fiado from public.sale_payments where sale_id = :'venda' \gset

select is((select count(*)::int from public.receivables(:'empresa')), 1, 'fiado aparece em "a receber"');
select is((select amount_cents - received_cents from public.receivables(:'empresa')), 7000::bigint, 'falta tudo');
select is((select customer_name from public.receivables(:'empresa')), 'Maria Aparecida Souza', 'mostra o cliente');

-- Recebimento parcial
select is(public.receive_payment(:'fiado', 2500, 'pix'), 4500::bigint, 'recebe parte e devolve o que falta');
select is((select received_cents from public.receivables(:'empresa')), 2500::bigint, 'a receber soma o que já entrou');
select ok((select paid_at is null from public.sale_payments where id = :'fiado'), 'ainda não está quitado');

select throws_ok(format($$ select public.receive_payment(%L, 4600, 'pix') $$, :'fiado'), '23514', null, 'não recebe mais do que falta');
select throws_ok(format($$ select public.receive_payment(%L, 0, 'pix') $$, :'fiado'), '22023', null, 'valor zero é recusado');
select throws_ok(format($$ select public.receive_payment(%L, 100, 'fiado') $$, :'fiado'), '22023', null, 'forma inválida é recusada');

-- Recebimento do resto quita
select is(public.receive_payment(:'fiado', 4500, 'cash'), 0::bigint, 'quita o fiado');
select ok((select paid_at is not null from public.sale_payments where id = :'fiado'), 'fiado marcado como pago');
select is((select count(*)::int from public.receivables(:'empresa')), 0, 'sai de "a receber"');
select throws_ok(format($$ select public.receive_payment(%L, 100, 'pix') $$, :'fiado'), '23514', null, 'não recebe fiado quitado');
select is((select sum(amount_cents)::bigint from public.receivable_payments where sale_payment_id = :'fiado'), 7000::bigint, 'recebimentos somam o valor');

-- Venda paga na hora não é fiado
select public.create_sale(:'empresa', jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 3500))
)) ->> 'id' as venda_pix \gset
select throws_ok(format($$ select public.receive_payment(%L, 100, 'pix') $$, (select id from public.sale_payments where sale_id = :'venda_pix')),
  '23514', null, 'só o fiado recebe depois da venda');

-- Venda cancelada some de "a receber"
select public.create_sale(:'empresa', jsonb_build_object(
  'customer_id', :'maria',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 3500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'store_credit', 'amount_cents', 3500, 'due_date', '2027-02-10'))
)) ->> 'id' as venda2 \gset
select is((select count(*)::int from public.receivables(:'empresa')), 1, 'novo fiado em aberto');
select public.cancel_sale(:'venda2', 'cliente desistiu');
select is((select count(*)::int from public.receivables(:'empresa')), 0, 'cancelar a venda tira o fiado de "a receber"');

-- Isolamento: outra empresa não vê nem mexe
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e2", "role": "authenticated"}';
select public.create_company('Outra Loja') as outra \gset
select is((select count(*)::int from public.receivable_payments), 0, 'outra empresa não lê recebimentos');
select throws_ok(format($$ select * from public.receivables(%L) $$, :'empresa'), '42501', null, 'outra empresa não lista o "a receber"');
select throws_ok(format($$ select public.receive_payment(%L, 100, 'pix') $$, :'fiado'), '42501', null, 'outra empresa não recebe fiado alheio');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000e1", "role": "authenticated"}';

-- Comprovante público: sem login, só o permitido
select token from (select receipt_token as token from public.sales where id = :'venda') t \gset
reset role;
set local role anon;
select is(public.public_receipt('nao-existe'), null::jsonb, 'código inválido não devolve nada');
select is((public.public_receipt(:'token') ->> 'customer_first_name'), 'Maria', 'só o primeiro nome do cliente');
select is((public.public_receipt(:'token') ->> 'company_name'), 'Loja Fiado', 'mostra a empresa');
select ok(not (public.public_receipt(:'token')::text ~* '(cost|phone_customer|customer_id|company_id|Souza|14991121573)'),
  'não vaza custo, ids nem sobrenome e telefone do cliente');
select throws_ok($$ select count(*) from public.sales $$, '42501', null, 'anon não lê as vendas direto');

select * from finish();
rollback;
