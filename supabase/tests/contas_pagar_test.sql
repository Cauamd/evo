-- F3 T10: contas a pagar. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000b1', 'dona-pag@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000b2', 'outra-pag@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b1", "role": "authenticated"}';
select public.create_company('Loja Pagar') as empresa \gset

select public.add_payable(:'empresa', 'Aluguel', 'Imobiliária', 150000, current_date + 5) as conta \gset
select is((select count(*)::int from public.payables where company_id = :'empresa'), 1, 'dono lança e lê a conta (teste grátis vale como Deluxe)');
select throws_ok(format($$ select public.add_payable(%L, 'Luz', null, 0, current_date) $$, :'empresa'), '22023', null, 'valor zero não vale');
select throws_ok(format($$ select public.add_payable(%L, 'x', null, 100, current_date) $$, :'empresa'), '23514', null, 'descrição curta não vale');

select public.mark_payable_paid(:'conta');
select ok((select paid_at is not null from public.payables where id = :'conta'), 'marca como paga');
select public.mark_payable_paid(:'conta', false);
select ok((select paid_at is null from public.payables where id = :'conta'), 'desfaz o pagamento');

-- P2: o "A pagar" do Dashboard soma as contas lançadas e as compras em aberto (como a tela Contas a pagar).
select public.set_company_module(:'empresa', 'reports', true);
select public.set_company_module(:'empresa', 'dashboard', true);
select public.set_company_module(:'empresa', 'purchases', true);
select public.create_purchase(:'empresa', jsonb_build_object('items', jsonb_build_array(
  jsonb_build_object('description', 'Frete', 'quantity', 1, 'unit_cost_cents', 5000)))) as compra \gset
select is((public.dashboard_metrics(:'empresa', extract(year from current_date)::int, extract(month from current_date)::int) ->> 'payable_cents')::bigint,
  155000::bigint, 'dashboard: conta lançada + compra em aberto');
select public.set_purchase_paid(:'compra', true);
select is((public.dashboard_metrics(:'empresa', extract(year from current_date)::int, extract(month from current_date)::int) ->> 'payable_cents')::bigint,
  150000::bigint, 'compra paga sai do a pagar');
select public.mark_payable_paid(:'conta');
select is((public.dashboard_metrics(:'empresa', extract(year from current_date)::int, extract(month from current_date)::int) ->> 'payable_cents')::bigint,
  0::bigint, 'conta paga também sai');
select public.mark_payable_paid(:'conta', false);

select throws_ok($$ insert into public.payables (company_id, description, amount_cents, due_on) values (gen_random_uuid(), 'Direto', 100, current_date) $$, '42501', null, 'escrita direta na tabela é negada');

set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b2", "role": "authenticated"}';
select is((select count(*)::int from public.payables), 0, 'estranho não vê as contas');
select throws_ok(format($$ select public.mark_payable_paid(%L) $$, :'conta'), '42501', null, 'estranho não paga a conta');

reset role;
update public.subscriptions set trial_ends_at = (now() at time zone 'America/Sao_Paulo')::date - 1 where company_id = :'empresa';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b1", "role": "authenticated"}';
select throws_ok(format($$ select public.add_payable(%L, 'Internet', null, 9000, current_date) $$, :'empresa'), '53400', null, 'Essencial não tem contas a pagar');

select * from finish();
rollback;
