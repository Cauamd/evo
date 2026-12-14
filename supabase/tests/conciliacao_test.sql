-- F4 T6: Conciliação de extrato. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-000000000ab1', 'dona-conc@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-000000000ab2', 'func-conc@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000ab1", "role": "authenticated"}';
select public.create_company('Loja Extrato', null, null, array['customers', 'products', 'stock', 'sales']) as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'service', 'Corte', 'un', 18000) returning id as corte \gset
select public.create_sale(:'empresa', jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', :'corte', 'quantity', 1, 'unit_price_cents', 18000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 18000)))) ->> 'id' as venda \gset
select (now() at time zone 'America/Sao_Paulo')::date as hoje \gset

select public.import_statement(:'empresa', 'extrato.ofx', 'ofx', jsonb_build_array(
  jsonb_build_object('hash', 'ln_a', 'date', :'hoje', 'description', 'PIX RECEBIDO', 'amount_cents', 18000, 'bank_id', 'EX001'),
  jsonb_build_object('hash', 'ln_b', 'date', :'hoje', 'description', 'TARIFA', 'amount_cents', -1290),
  jsonb_build_object('hash', 'ln_c', 'date', :'hoje', 'description', 'TED RECEBIDA', 'amount_cents', 32000))) as imp \gset
select is((:'imp'::jsonb ->> 'new')::int, 3, 'importa 3 linhas');
select is((public.import_statement(:'empresa', 'extrato.ofx', 'ofx', jsonb_build_array(
  jsonb_build_object('hash', 'ln_a', 'date', :'hoje', 'description', 'PIX RECEBIDO', 'amount_cents', 18000))) ->> 'skipped')::int, 1, 'reimportar não duplica');
select is((select count(*)::int from public.statement_lines where company_id = :'empresa'), 3, 'continuam 3 linhas');
select throws_ok(format($$ insert into public.statement_lines (company_id, import_id, line_hash, posted_on, description, amount_cents) values (%L, gen_random_uuid(), 'x', current_date, 'x', 1) $$, :'empresa'),
  '42501', null, 'escrita direta é negada');

-- Candidatos e conciliação
select (select id from public.sale_payments where sale_id = :'venda') as pagamento \gset
select ok(exists (select 1 from public.reconcile_candidates(:'empresa', :'hoje', :'hoje') where kind = 'sale_payment' and id = :'pagamento'), 'o pix da venda é candidato');
select id as linha_a from public.statement_lines where line_hash = 'ln_a' \gset
select lives_ok(format($$ select public.match_statement_line(%L, 'sale_payment', %L) $$, :'linha_a', :'pagamento'), 'concilia com a venda');
select ok(not exists (select 1 from public.reconcile_candidates(:'empresa', :'hoje', :'hoje') where id = :'pagamento'), 'conciliado sai dos candidatos');
select id as linha_b from public.statement_lines where line_hash = 'ln_b' \gset
select throws_ok(format($$ select public.match_statement_line(%L, 'sale_payment', %L) $$, :'linha_b', :'pagamento'), '22023', null, 'o mesmo lançamento não concilia duas linhas');

-- Criar lançamento
select public.create_entry_from_line(:'linha_b', 'Impostos e taxas');
select is((select amount_cents from public.expenses where company_id = :'empresa' and description = 'TARIFA'), 1290::bigint, 'saída vira despesa avulsa');
select is((select status from public.statement_lines where id = :'linha_b'), 'matched', 'e fica conciliada');
select id as linha_c from public.statement_lines where line_hash = 'ln_c' \gset
select public.create_entry_from_line(:'linha_c');
select ok(exists (select 1 from jsonb_array_elements(public.cash_flow(:'empresa', :'hoje', :'hoje') -> 'events') e where e ->> 'label' = 'Receita avulsa'), 'entrada vira receita avulsa no fluxo');

select public.set_statement_line_status(:'linha_b', 'pending');
select ok(not exists (select 1 from public.expenses where company_id = :'empresa' and description = 'TARIFA'), 'desfazer apaga a despesa criada pela linha');

-- Só o dono
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-000000000ab2', 'staff');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000ab2", "role": "authenticated"}';
select is((select count(*)::int from public.statement_lines where company_id = :'empresa'), 0, 'funcionário não vê o extrato');
select throws_ok(format($$ select public.import_statement(%L, 'x.csv', 'csv', '[{"hash":"z","date":"2026-01-01","description":"x","amount_cents":1}]') $$, :'empresa'), '42501', null, 'funcionário não importa');

select * from finish();
rollback;
