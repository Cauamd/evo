-- T5 (correções da vistoria): IP do aprovador de orçamento e valor da assinatura.
-- Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000d4', 'dona-seg@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000d5', 'func-seg@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d4", "role": "authenticated"}';
select public.create_company('Loja Segura', null, null, array['customers', 'products', 'stock', 'sales', 'quotes']) as empresa \gset
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000d5', 'staff');
update public.subscriptions set price_cents = 9900, notes = 'combinado por telefone' where company_id = :'empresa';
select vault.create_secret('chave-do-servidor-de-teste', 'quote_decide_key');

-- Dois orçamentos enviados, com link público
insert into public.quotes (id, company_id, number, status, valid_until, customer_name, public_code)
values ('77777777-0000-0000-0000-000000000001', :'empresa', 1, 'sent', (now() at time zone 'America/Sao_Paulo')::date + 7, 'Cliente A', repeat('a', 64)),
       ('77777777-0000-0000-0000-000000000002', :'empresa', 2, 'sent', (now() at time zone 'America/Sao_Paulo')::date + 7, 'Cliente B', repeat('b', 64));

-- Anônimo com IP falso e sem chave: grava "não verificado"
set local role anon;
select is(public.decide_quote(repeat('a', 64), true, '1.2.3.4') ->> 'status', 'approved', 'anônimo consegue aprovar pelo link');
reset role;
select is((select decided_ip from public.quotes where id = '77777777-0000-0000-0000-000000000001'), 'não verificado', 'sem chave, o IP falso não vale');

-- Com chave errada: também "não verificado"
set local role anon;
select public.decide_quote(repeat('b', 64), false, '9.9.9.9', 'chave-errada');
reset role;
select is((select decided_ip from public.quotes where id = '77777777-0000-0000-0000-000000000002'), 'não verificado', 'chave errada não valida o IP');

-- Com a chave certa (servidor do site): o IP vale
reset role;
update public.quotes set status = 'sent', decided_at = null, decided_ip = null where id = '77777777-0000-0000-0000-000000000002';
set local role anon;
select public.decide_quote(repeat('b', 64), true, '203.0.113.7', 'chave-do-servidor-de-teste');
reset role;
select is((select decided_ip from public.quotes where id = '77777777-0000-0000-0000-000000000002'), '203.0.113.7', 'com a chave do servidor, o IP vale');

-- Funcionário (e dono) não leem price_cents nem notes direto da tabela
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000d5", "role": "authenticated"}';
select throws_ok($$ select price_cents from public.subscriptions $$, '42501', null, 'funcionário não lê price_cents');
select throws_ok($$ select notes from public.subscriptions $$, '42501', null, 'funcionário não lê as anotações internas');
select is((select plan from public.subscriptions limit 1), 'essencial', 'o resto da assinatura continua legível');

reset role;
select * from finish();
rollback;
