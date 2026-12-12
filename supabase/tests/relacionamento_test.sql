-- F3 T13: lembrete de aniversário, cliente parado e melhores clientes. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000a6', 'dona-rel@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000a7', 'outra-rel@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a6", "role": "authenticated"}';
select public.create_company('Loja Relacionamento') as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Caneca', 'un', 10000) returning id as caneca \gset
select public.set_initial_stock(:'caneca', 100);
insert into public.customers (company_id, name, birthday) values (:'empresa', 'Maria Souza', ((now() at time zone 'America/Sao_Paulo')::date + 2) - interval '30 years') returning id as maria \gset
insert into public.customers (company_id, name, birthday) values (:'empresa', 'Joao Longe', ((now() at time zone 'America/Sao_Paulo')::date + 30) - interval '30 years') returning id as joao \gset
insert into public.customers (company_id, name) values (:'empresa', 'Carlos Parado') returning id as carlos \gset

select public.refresh_notifications(:'empresa');
select is((select title from public.notifications where company_id = :'empresa' and kind = 'birthday'), 'Aniversário de Maria em 2 dias', 'aviso de aniversário próximo');
select is((select count(*)::int from public.notifications where company_id = :'empresa' and kind = 'birthday'), 1, 'só quem faz aniversário nos próximos dias');

-- Carlos comprou há 90 dias; Maria comprou agora (duas vendas)
select public.create_sale(:'empresa', jsonb_build_object('customer_id', :'carlos',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 10000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 10000)))) ->> 'id' as venda_carlos \gset
-- create_sale joga para hoje a venda com mais de 7 dias; voltamos a data como superusuário.
reset role;
update public.sales set sold_at = now() - interval '90 days' where id = :'venda_carlos';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a6", "role": "authenticated"}';
select public.create_sale(:'empresa', jsonb_build_object('customer_id', :'maria',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 3, 'unit_price_cents', 10000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 30000))));
select public.create_sale(:'empresa', jsonb_build_object('customer_id', :'maria',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 10000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 10000))));

select public.refresh_notifications(:'empresa');
select is((select count(*)::int from public.notifications where company_id = :'empresa' and kind = 'customer_idle'), 1, 'um cliente parado');
select ok((select title from public.notifications where company_id = :'empresa' and kind = 'customer_idle') like 'Carlos não compra há 90 dias', 'texto do cliente parado');

select is((select name from public.best_customers(:'empresa', current_date - 365, current_date, 10) limit 1), 'Maria Souza', 'melhor cliente primeiro');
select is((select total_cents from public.best_customers(:'empresa', current_date - 365, current_date, 10) limit 1), 40000::bigint, 'total do melhor cliente');
select is((select count(*)::int from public.best_customers(:'empresa', current_date - 365, current_date, 10)), 2, 'só quem comprou');

set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a7", "role": "authenticated"}';
select throws_ok(format($$ select * from public.best_customers(%L, current_date - 30, current_date) $$, :'empresa'), '42501', null, 'estranho não vê os melhores clientes');

select * from finish();
rollback;
