-- F2 T5: tags, anotações, duplicidade e mais comprados. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(21);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000a1', 'dona-cli@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000a2', 'func-cli@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000a3', 'outra-cli@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select public.create_company('Loja Clientes') as empresa \gset
insert into public.customers (company_id, name, phone, document, tags)
values (:'empresa', 'Maria Souza', '14991121573', '52998224725', array['  Atacado ', 'atacado', 'Recorrente'])
returning id as maria \gset
insert into public.customers (company_id, name) values (:'empresa', 'João Lima') returning id as joao \gset

-- Tags
select is((select tags from public.customers where id = :'maria'), array['atacado', 'recorrente'], 'tags em minúsculas, sem repetir');
select throws_ok(format($$ update public.customers set tags = (select array_agg('t' || g) from generate_series(1, 11) g) where id = %L $$, :'maria'),
  '23514', null, 'até 10 tags');
select throws_ok(format($$ update public.customers set tags = array[repeat('x', 31)] where id = %L $$, :'maria'),
  '23514', null, 'tag com até 30 letras');
select lives_ok(format($$ update public.customers set tags = array['vip'] where id = %L $$, :'maria'), 'troca as tags');

-- Duplicidade
select is((select count(*)::int from public.find_duplicate_customers(:'empresa', '(14) 99112-1573', null)), 1, 'acha pelo telefone (com máscara)');
select is((select reason from public.find_duplicate_customers(:'empresa', '14991121573', null)), 'phone', 'motivo: telefone');
select is((select reason from public.find_duplicate_customers(:'empresa', null, '529.982.247-25')), 'document', 'motivo: documento');
select is((select reason from public.find_duplicate_customers(:'empresa', '14991121573', '52998224725')), 'phone_document', 'motivo: os dois');
select is((select count(*)::int from public.find_duplicate_customers(:'empresa', '14991121573', null, :'maria')), 0, 'na edição, ignora o próprio cliente');
select is((select count(*)::int from public.find_duplicate_customers(:'empresa', null, null)), 0, 'sem telefone nem documento, não acha nada');
select is((select count(*)::int from public.find_duplicate_customers(:'empresa', '11999990000', null)), 0, 'telefone novo não duplica');

-- Anotações
insert into public.customer_notes (company_id, customer_id, body) values (:'empresa', :'maria', '  Prefere falar à tarde  ') returning id as nota \gset
select is((select body from public.customer_notes where id = :'nota'), 'Prefere falar à tarde', 'anotação guardada sem espaços nas pontas');
select throws_ok(format($$ insert into public.customer_notes (company_id, customer_id, body) values (%L, %L, '   ') $$, :'empresa', :'maria'),
  '23514', null, 'anotação vazia é recusada');
select throws_ok(format($$ update public.customer_notes set body = 'outra' where id = %L $$, :'nota'),
  '42501', null, 'anotação não se edita');

-- Mais comprados
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents) values (:'empresa', 'product', 'Caneca', 'un', 3500, 1000) returning id as caneca \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents) values (:'empresa', 'product', 'Boné', 'un', 4500, 2000) returning id as bone \gset
select public.set_initial_stock(:'caneca', 20);
select public.set_initial_stock(:'bone', 20);
select public.create_sale(:'empresa', jsonb_build_object('customer_id', :'maria',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 3, 'unit_price_cents', 3500), jsonb_build_object('product_id', :'bone', 'quantity', 1, 'unit_price_cents', 4500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 15000)))) ->> 'id' as venda \gset
select public.create_sale(:'empresa', jsonb_build_object('customer_id', :'joao',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'bone', 'quantity', 5, 'unit_price_cents', 4500)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 22500))));
select is((select name from public.customer_top_products(:'maria') limit 1), 'Caneca', 'mais comprado da Maria: Caneca');
select is((select quantity from public.customer_top_products(:'maria') limit 1), 3::numeric, 'quantidade somada');
select is((select count(*)::int from public.customer_top_products(:'maria')), 2, 'só o que a Maria comprou (não o do João)');

-- Funcionário e outra empresa
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000a2', 'staff');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a2", "role": "authenticated"}';
select is((select count(*)::int from public.customer_notes), 1, 'funcionário lê as anotações');
select lives_ok(format($$ delete from public.customer_notes where id = %L $$, :'nota'), 'funcionário apaga (sem erro)');
select is((select count(*)::int from public.customer_notes), 1, 'mas só o autor ou o dono apaga de fato');

set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a3", "role": "authenticated"}';
select throws_ok(format($$ select * from public.customer_top_products(%L) $$, :'maria'), '42501', null, 'outra empresa não vê o histórico');

select * from finish();
rollback;
