-- F3 T1: planos, recursos, níveis por módulo e limites do Essencial. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000d1', 'dona-plano@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000d2', 'outra-plano@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000d3', 'admin-plano@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d1", "role": "authenticated"}';
select public.create_company('Loja Planos') as empresa \gset

select is(public.current_plan(:'empresa'), 'deluxe', 'conta nova: 14 dias de Deluxe');
select ok(public.plan_allows(:'empresa', 'cobranca'), 'Deluxe tem cobrança');
select is(public.module_level(:'empresa', 'cash'), 'avancado', 'Deluxe: caixa avançado');

-- Fim do teste: Essencial com limites, sem bloquear
reset role;
update public.subscriptions set trial_ends_at = (now() at time zone 'America/Sao_Paulo')::date - 1 where company_id = :'empresa';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d1", "role": "authenticated"}';
select is(public.current_plan(:'empresa'), 'essencial', 'teste vencido: Essencial');
select ok(public.can_write(:'empresa'), 'não existe mais modo só leitura');
select is(public.plan_limit(:'empresa', 'products'), 20, 'limite de produtos do Essencial');

insert into public.customers (company_id, name) select :'empresa', 'Cliente ' || g from generate_series(1, 10) g;
select throws_ok(format($$ insert into public.customers (company_id, name) values (%L, 'Cliente 11') $$, :'empresa'),
  '53400', null, '11º cliente passa do limite');

insert into public.products (company_id, kind, name, unit, price_cents) select :'empresa', 'product', 'Item ' || g, 'un', 100 from generate_series(1, 20) g;
select throws_ok(format($$ insert into public.products (company_id, kind, name, unit, price_cents) values (%L, 'product', 'Item 21', 'un', 100) $$, :'empresa'),
  '53400', null, '21º produto passa do limite');

-- Cliente arquivado deixa de contar
update public.customers set active = false where company_id = :'empresa' and name = 'Cliente 1';
select lives_ok(format($$ insert into public.customers (company_id, name) values (%L, 'Cliente 12') $$, :'empresa'), 'arquivar libera espaço');

-- Pedido de plano
select lives_ok(format($$ select public.request_plan(%L, 'completo', 'yearly') $$, :'empresa'), 'dono pede plano');
select is(public.my_subscription(:'empresa') ->> 'requested_plan', 'completo', 'pedido fica aguardando');

-- Admin confirma e o pedido some
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d3", "role": "authenticated", "aal": "aal2", "app_metadata": {"role": "evo_admin"}}';
select lives_ok(format($$ select public.admin_set_subscription(%L, 'active', null, (now() at time zone 'America/Sao_Paulo')::date + 365, 109900, null, 'completo', 'yearly') $$, :'empresa'), 'admin confirma o plano');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d1", "role": "authenticated"}';
select is(public.current_plan(:'empresa'), 'completo', 'plano confirmado vale');
select ok(public.my_subscription(:'empresa') -> 'requested_plan' = 'null'::jsonb, 'pedido pendente limpo');
select is(public.module_level(:'empresa', 'sales'), 'intermediario', 'Completo: vendas intermediário');

-- Outra pessoa não pede plano de empresa alheia
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d2", "role": "authenticated"}';
select throws_ok(format($$ select public.request_plan(%L, 'deluxe', 'monthly') $$, :'empresa'), '42501', null, 'estranho não pede plano');

select * from finish();
rollback;
