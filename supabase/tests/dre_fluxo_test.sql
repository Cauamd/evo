-- F4 T5: DRE e fluxo de caixa. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(15);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000f1', 'dona-dre@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000f2', 'func-dre@teste.dev', now());

-- Recorrência (função pura)
select is((select count(*)::int from public.expense_occurrences('2026-01-31', null, 'monthly', '2026-01-01', '2026-04-30')), 4, 'mensal: 4 meses');
select is((select max(d) from public.expense_occurrences('2026-01-31', null, 'monthly', '2026-02-01', '2026-02-28') d), '2026-02-28'::date, 'dia 31 cai no último dia de fevereiro');
select is((select array_agg(d order by d) from public.expense_occurrences('2026-01-31', null, 'monthly', '2026-03-01', '2026-03-31') d), array['2026-03-31'::date], 'e volta para o dia 31 em março');
select is((select count(*)::int from public.expense_occurrences('2026-03-02', '2026-03-20', 'weekly', '2026-03-01', '2026-03-31')), 3, 'semanal respeita o fim');
select is((select count(*)::int from public.expense_occurrences('2026-03-10', null, 'none', '2026-03-01', '2026-03-31')), 1, 'avulsa: uma vez');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f1", "role": "authenticated"}';
select public.create_company('Loja DRE', null, null, array['customers', 'products', 'stock', 'sales']) as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents) values (:'empresa', 'product', 'Caneca', 'un', 5000, 2000) returning id as caneca \gset
select public.set_initial_stock(:'caneca', 10);
-- Venda com desconto: tabela 2 x 50 = 100; vendida por 90 (desconto de 10)
select public.create_sale(:'empresa', jsonb_build_object('discount_cents', 1000,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 2, 'unit_price_cents', 5000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 9000))));

select (now() at time zone 'America/Sao_Paulo')::date as hoje \gset
insert into public.expenses (company_id, description, category, recurrence, amount_cents, starts_on)
  values (:'empresa', 'Aluguel', 'Ocupação', 'monthly', 1500, :'hoje');

select public.finance_dre(:'empresa', :'hoje', :'hoje') as dre \gset
select is((:'dre'::jsonb ->> 'gross_cents')::bigint, 10000::bigint, 'receita bruta pelo preço de tabela');
select is((:'dre'::jsonb ->> 'net_cents')::bigint, 9000::bigint, 'receita líquida é o total vendido');
select is((:'dre'::jsonb ->> 'cogs_cents')::bigint, 4000::bigint, 'custo das mercadorias vendidas');
select is((:'dre'::jsonb -> 'expenses' -> 0 ->> 'amount_cents')::bigint, 1500::bigint, 'despesa do mês entra no DRE');

select public.set_opening_balance(:'empresa', 2000);
select public.cash_flow(:'empresa', :'hoje', (:'hoje'::date + 40)) as fluxo \gset
select is((:'fluxo'::jsonb ->> 'opening_cents')::bigint, 2000::bigint, 'saldo inicial guardado');
select ok(exists (select 1 from jsonb_array_elements(:'fluxo'::jsonb -> 'events') e where e ->> 'label' = 'Vendas' and (e ->> 'amount_cents')::bigint = 9000), 'venda recebida entra no fluxo');
select ok(exists (select 1 from jsonb_array_elements(:'fluxo'::jsonb -> 'events') e where e ->> 'label' = 'Aluguel' and (e ->> 'projected')::boolean), 'aluguel do mês que vem aparece projetado');

-- Só o dono, e só no plano
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000f2', 'staff');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f2", "role": "authenticated"}';
select throws_ok(format($$ select public.finance_dre(%L, current_date, current_date) $$, :'empresa'), '42501', null, 'funcionário não vê o DRE');
select is((select count(*)::int from public.expenses where company_id = :'empresa'), 0, 'funcionário não vê as despesas');

reset role;
update public.subscriptions set trial_ends_at = (now() at time zone 'America/Sao_Paulo')::date - 1 where company_id = :'empresa';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f1", "role": "authenticated"}';
select throws_ok(format($$ select public.cash_flow(%L, current_date, current_date) $$, :'empresa'), '53400', null, 'fora do Deluxe o fluxo é bloqueado');

select * from finish();
rollback;
