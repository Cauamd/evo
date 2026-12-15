-- F4 T11: Histórico de alterações e backup. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000d01', 'dona-hist@teste.dev', now(), '{"name": "Dona Hist"}'),
  ('aaaaaaaa-0000-0000-0000-000000000d02', 'func-hist@teste.dev', now(), '{}');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000d01", "role": "authenticated"}';
select public.create_company('Loja Histórico', null, null, array['customers', 'products', 'stock', 'sales']) as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Caneca', 'un', 2500) returning id as caneca \gset
insert into public.customers (company_id, name, phone, tags) values (:'empresa', 'Ana Souza', '11987654321', array['vip']) returning id as ana \gset

-- Mudanças
update public.products set price_cents = 2900 where id = :'caneca';
update public.products set name = 'Caneca grande', min_stock = 2 where id = :'caneca';
update public.customers set phone = '11911112222', tags = array['vip', 'atacado'] where id = :'ana';
reset role;
update public.customers set updated_at = now() where id = :'ana';
set local role authenticated;

select is((select count(*)::int from public.history_entries(:'empresa')), 3, 'três alterações (mexer só no updated_at não conta)');
select is((select entity from public.history_entries(:'empresa', 'preco')), 'preco', 'preço tem linha própria');
select is((select changes -> 0 ->> 'label' from public.history_entries(:'empresa', 'preco')), 'Preço de venda', 'com o rótulo do campo');
select is((select (changes -> 0 -> 'before')::bigint from public.history_entries(:'empresa', 'preco')), 2500::bigint, 'e o valor de antes');
select is((select user_name from public.history_entries(:'empresa', 'cliente')), 'Dona Hist', 'mostra quem mudou');

-- Voltar um campo e a alteração inteira
select id as alt_cliente from public.history_entries(:'empresa', 'cliente') \gset
select lives_ok(format($$ select public.revert_change(%s, 'phone') $$, :'alt_cliente'), 'volta o telefone');
select is((select phone from public.customers where id = :'ana'), '11987654321', 'telefone voltou');
select is((select tags from public.customers where id = :'ana'), array['vip', 'atacado'], 'o outro campo ficou');
select lives_ok(format($$ select public.revert_change(%s) $$, :'alt_cliente'), 'volta o resto');
select is((select tags from public.customers where id = :'ana'), array['vip'], 'tags voltaram');

-- Estoque manual entra; o dono baixa o backup
select public.adjust_stock(:'caneca', 5, 'adjustment', 'count', 'conferência');
select ok(exists (select 1 from public.history_entries(:'empresa', 'estoque') where title = 'Caneca grande' and changes -> 0 ->> 'field' = 'quantity'), 'movimento manual de estoque entra');
select ok((public.backup_company_data(:'empresa') -> 'tables' -> 'products') @> jsonb_build_array(jsonb_build_object('name', 'Caneca grande')), 'backup leva os produtos');

-- Funcionário não vê
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-000000000d02', 'staff');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000d02", "role": "authenticated"}';
select throws_ok(format($$ select * from public.history_entries(%L) $$, :'empresa'), '42501', null, 'funcionário não vê o histórico');
select throws_ok(format($$ select public.backup_company_data(%L) $$, :'empresa'), '42501', null, 'nem baixa o backup');

select * from finish();
rollback;
