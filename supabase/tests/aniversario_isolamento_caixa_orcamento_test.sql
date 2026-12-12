-- T7 (correções da vistoria): aniversário na virada do ano e isolamento de cash_sessions e quote_items.
-- Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

-- Próxima data de aniversário
select is(public.next_birthday('1990-01-01', '2026-12-30'), '2027-01-01'::date, 'aniversário de 1º de janeiro, visto em 30/12, é no ano seguinte');
select is(public.next_birthday('1990-12-31', '2026-12-30'), '2026-12-31'::date, 'aniversário em 31/12 visto em 30/12 é no mesmo ano');
select is(public.next_birthday('1990-06-10', '2026-06-10'), '2026-06-10'::date, 'aniversário hoje conta como hoje');
select is(public.next_birthday('1990-06-09', '2026-06-10'), '2027-06-09'::date, 'aniversário de ontem só volta no ano que vem');
select is(public.next_birthday('1992-02-29', '2027-02-27'), '2027-02-28'::date, '29/02 vira 28/02 em ano sem bissexto');

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000f4', 'dona-iso1@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000f5', 'dona-iso2@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f4", "role": "authenticated"}';
select public.create_company('Loja Iso A', null, null, array['customers', 'products', 'stock', 'sales', 'quotes', 'cash']) as emp_a \gset

-- Aniversário daqui a 2 dias vira aviso
insert into public.customers (company_id, name, birthday)
values (:'emp_a', 'Marta Aniversariante', ((now() at time zone 'America/Sao_Paulo')::date + 2) - interval '30 years');
select public.refresh_notifications(:'emp_a');
select is((select count(*)::int from public.notifications where company_id = :'emp_a' and kind = 'birthday'), 1, 'aniversário nos próximos dias gera aviso');

-- Caixa e orçamento da empresa A
insert into public.products (company_id, kind, name, unit, price_cents) values (:'emp_a', 'product', 'Caneca', 'un', 3500) returning id as caneca \gset
select public.open_cash_session(:'emp_a', 1000) as sessao \gset
select (public.save_quote(:'emp_a', jsonb_build_object('customer_name', 'Cliente A', 'send', true,
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 2, 'unit_price_cents', 3500)))) ->> 'id') as orc \gset
select is((select count(*)::int from public.cash_sessions), 1, 'dona A lê a sessão de caixa');
select is((select count(*)::int from public.quote_items), 1, 'dona A lê os itens do orçamento');

-- Empresa B não vê nem altera
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f5", "role": "authenticated"}';
select public.create_company('Loja Iso B', null, null, array['customers', 'products', 'stock', 'sales', 'quotes', 'cash']) as emp_b \gset
select is((select count(*)::int from public.cash_sessions), 0, 'empresa B não lê sessões de caixa da A');
select is((select count(*)::int from public.quote_items), 0, 'empresa B não lê itens de orçamento da A');
select throws_ok(format($$ update public.cash_sessions set opening_cents = 0 where id = %L $$, :'sessao'), '42501', null, 'cliente não altera sessão de caixa direto');
select throws_ok(format($$ delete from public.quote_items where quote_id = %L $$, :'orc'), '42501', null, 'cliente não apaga item de orçamento direto');
select throws_ok(format($$ select public.close_cash_session(%L, 0) $$, :'emp_a'), '42501', null, 'empresa B não fecha o caixa da A');
select throws_ok(format($$ select public.save_quote(%L, '{"items": []}') $$, :'emp_a'), '42501', null, 'empresa B não grava orçamento na A');

reset role;
select * from finish();
rollback;
