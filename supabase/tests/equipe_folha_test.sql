-- F3 T12: equipe e folha (cálculo, vale, comissão, recibo, CPF só para o dono). Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000a1', 'dona-fp@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000a2', 'func-fp@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000a3', 'outra-fp@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select public.create_company('Loja Folha', null, null, array['customers', 'products', 'stock', 'sales', 'customer_history', 'payroll']) as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Caneca', 'un', 10000) returning id as caneca \gset
select public.set_initial_stock(:'caneca', 50);

insert into public.employees (company_id, name, role, cpf, pix_key, pay_type, amount_cents, commission_pct, pay_day)
values (:'empresa', 'Ana Paula Lima', 'Vendedora', '12345678909', 'ana@email.com', 'monthly', 200000, 5, 31) returning id as ana \gset
insert into public.employees (company_id, name, pay_type, amount_cents) values (:'empresa', 'Beto Dias', 'daily', 10000) returning id as beto \gset

select throws_ok(format($$ insert into public.employees (company_id, name, cpf) values (%L, 'Ruim', '123') $$, :'empresa'), '23514', null, 'CPF precisa ter 11 dígitos');

-- Venda do mês atual atribuída à Ana (2 canecas = 20000)
select public.create_sale(:'empresa', jsonb_build_object('items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 2, 'unit_price_cents', 10000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 20000)))) ->> 'id' as venda \gset
select public.set_sale_seller(:'venda', :'ana');
select is((select seller_id from public.sales where id = :'venda'), :'ana'::uuid, 'venda ficou com a vendedora');

select to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM') as mes \gset
select public.add_payroll_advance(:'ana', 'advance', 15000, 'Vale do mês') as vale \gset
select public.add_payroll_advance(:'ana', 'discount', 1000, 'Atraso');
select public.prepare_payroll_payment(:'ana', :'mes') as pg \gset
-- 200000 + 5% de 20000 (1000) - 15000 - 1000 = 185000
select is((select total_cents from public.payroll_payments where id = :'pg'), 185000::bigint, 'base + comissão − vale − desconto');
select is((select commission_cents from public.payroll_payments where id = :'pg'), 1000::bigint, 'comissão sobre as vendas do mês');
select is((select count(*)::int from public.payroll_payments where employee_id = :'ana'), 1, 'um pagamento por período');
select is(public.prepare_payroll_payment(:'ana', :'mes'), :'pg'::uuid, 'preparar de novo refaz o mesmo pagamento');

-- Diária: dias informados
select public.prepare_payroll_payment(:'beto', :'mes', 12) as pgb \gset
select is((select total_cents from public.payroll_payments where id = :'pgb'), 120000::bigint, 'diária × dias');

-- Vales maiores que o valor: nunca negativo
select public.add_payroll_advance(:'beto', 'advance', 500000, 'Adiantamento grande');
select public.prepare_payroll_payment(:'beto', :'mes', 1);
select is((select total_cents from public.payroll_payments where id = :'pgb'), 0::bigint, 'total nunca fica negativo');

-- Marcar como pago
select public.mark_payroll_paid(:'pg');
select is((select status from public.payroll_payments where id = :'pg'), 'paid', 'marcado como pago');
select is((select payment_id from public.payroll_advances where id = :'vale'), :'pg'::uuid, 'vale abatido neste pagamento');
select throws_ok(format($$ select public.prepare_payroll_payment(%L, %L) $$, :'ana', :'mes'), '22023', null, 'não refaz pagamento já feito');
select public_code as codigo from public.payroll_payments where id = :'pg' \gset

-- Recibo público
reset role;
set local role anon;
select is(public.public_payroll_receipt(:'codigo') ->> 'employee_name', 'Ana Paula Lima', 'recibo público abre');
select ok(public.public_payroll_receipt(repeat('a', 64)) is null, 'código errado não abre');

-- Funcionário: não lê CPF nem Pix, vê só a lista mascarada
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000a2', 'staff');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a2", "role": "authenticated"}';
select is((select count(*)::int from public.employees), 0, 'funcionário não lê a tabela de funcionários');
select is((select cpf_masked from public.employee_list(:'empresa') where name = 'Ana Paula Lima'), '123.***.***-09', 'CPF mascarado na lista');

-- Outra empresa
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a3", "role": "authenticated"}';
select throws_ok(format($$ select public.prepare_payroll_payment(%L, %L) $$, :'beto', :'mes'), '42501', null, 'estranho não mexe na folha');

select * from finish();
rollback;
