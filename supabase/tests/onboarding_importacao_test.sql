-- T6: finish_onboarding, import_rows (produtos e clientes) e logo. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000b1', 'dona@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000b2', 'func@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000b3', 'outra@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b1", "role": "authenticated"}';
select public.create_company('Loja Import') as empresa \gset
reset role;
insert into public.company_members (company_id, user_id, role)
values (:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000b2', 'staff');

-- Funcionário
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b2", "role": "authenticated"}';
select throws_ok(format($$ select public.finish_onboarding(%L) $$, :'empresa'), '42501', null,
  'funcionário não conclui o onboarding');
select throws_ok(
  format($$ select public.import_rows(%L, 'products', '[{"name": "Caneca", "price_cents": 3000}]') $$, :'empresa'),
  '42501', null, 'funcionário sem edit_products não importa produtos');
select is(
  (public.import_rows(:'empresa', 'customers', '[{"name": "Cliente do Func", "phone": "14991121573"}]') ->> 'inserted')::int,
  1, 'funcionário importa clientes');

-- Outra pessoa
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b3", "role": "authenticated"}';
select throws_ok(
  format($$ select public.import_rows(%L, 'customers', '[{"name": "Intrusa"}]') $$, :'empresa'),
  '42501', null, 'quem não é da empresa não importa');

-- Dona
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b1", "role": "authenticated"}';
select public.finish_onboarding(:'empresa') as primeira \gset
select ok(:'primeira'::timestamptz is not null, 'dona conclui o onboarding');
select is(public.finish_onboarding(:'empresa'), :'primeira'::timestamptz, 'concluir de novo não muda a data');

select public.import_rows(:'empresa', 'products', '[
  {"name": "Camiseta preta", "category": "Camisetas", "unit": "un", "price_cents": 5990, "cost_cents": 2500, "initial_stock": 10, "min_stock": 3, "sku": "CAM-P"},
  {"name": "Boné", "category": "camisetas", "price_cents": 4500, "initial_stock": 0},
  {"name": "camiseta PRETA", "price_cents": 1},
  {"name": "Outro com código repetido", "price_cents": 100, "sku": "CAM-P"},
  {"name": "Preço negativo", "price_cents": -5},
  {"name": "Arte", "kind": "service", "price_cents": 8000, "initial_stock": 5}
]') as r \gset
select is((:'r'::jsonb ->> 'inserted')::int, 3, 'importa as linhas boas');
select is(jsonb_array_length(:'r'::jsonb -> 'skipped'), 1, 'nome repetido é pulado');
select is((:'r'::jsonb -> 'skipped' -> 0 ->> 'row')::int, 2, 'pulado aponta a linha certa');
select is(jsonb_array_length(:'r'::jsonb -> 'errors'), 2, 'código repetido e preço negativo voltam como erro');
select is(
  (select count(*)::int from public.categories where company_id = :'empresa' and kind = 'product'),
  1, 'categoria criada uma vez, sem diferenciar maiúsculas');
select is(
  (select l.quantity from public.stock_levels l join public.products p on p.id = l.product_id where p.sku = 'CAM-P'),
  10::numeric, 'saldo inicial vira movimento e saldo');
select is(
  (select m.kind || '/' || m.ref_type from public.stock_movements m join public.products p on p.id = m.product_id where p.sku = 'CAM-P'),
  'initial/import', 'movimento inicial marcado como importação');
select is(
  (select track_stock from public.products where company_id = :'empresa' and name = 'Arte'),
  false, 'serviço nunca controla estoque, mesmo com saldo na planilha');

select is(
  (public.import_rows(:'empresa', 'customers', '[
    {"name": "Ana", "phone": "14991121573"},
    {"name": "Bia", "phone": "123"},
    {"name": "Caio", "document": "52998224725", "address": {"city": "Marília"}}
  ]') -> 'skipped' -> 0 ->> 'row')::int,
  0, 'cliente com telefone já cadastrado é pulado');
select is(
  (select count(*)::int from public.customers where company_id = :'empresa'),
  2, 'telefone inválido vira erro; os outros entram');

reset role;
select * from finish();
rollback;
