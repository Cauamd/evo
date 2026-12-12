-- T4 (correções da vistoria): limite de empresas, teste grátis só na 1ª e limite de convites.
-- Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000c1', 'serial@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000c2', 'outra-pessoa@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select public.create_company('Primeira') as primeira \gset
select public.create_company('Segunda') as segunda \gset

-- Teste grátis só na primeira empresa
select is(public.current_plan(:'primeira'), 'deluxe', '1ª empresa: 14 dias de Deluxe');
select is(public.current_plan(:'segunda'), 'essencial', '2ª empresa da mesma pessoa: Essencial, sem teste');
select is((select status from public.subscriptions where company_id = :'segunda'), 'active', '2ª empresa nasce ativa no Essencial');
select ok((select paid_until is null and trial_ends_at is null from public.subscriptions where company_id = :'segunda'), '2ª empresa sem vencimento');

-- Até 5 empresas por pessoa
select public.create_company('Terceira');
select public.create_company('Quarta');
select public.create_company('Quinta');
select throws_ok($$ select public.create_company('Sexta') $$, '54000', null, 'a 6ª empresa é recusada');

-- Outra pessoa não é afetada e tem o próprio teste
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c2", "role": "authenticated"}';
select public.create_company('Empresa de outra pessoa') as outra \gset
select is(public.current_plan(:'outra'), 'deluxe', 'outra pessoa tem o próprio teste grátis');
select throws_ok(format($$ select public.register_invite_send(%L, 'alguem@teste.dev') $$, :'primeira'), '42501', null, 'quem não é dono não registra convite');

-- Convites: 10 por hora por empresa
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select lives_ok(format($$ select public.register_invite_send(%L, 'pessoa' || g || '@teste.dev') from generate_series(1, 10) g $$, :'primeira'), '10 convites na hora passam');
select throws_ok(format($$ select public.register_invite_send(%L, 'pessoa11@teste.dev') $$, :'primeira'), '54000', null, 'o 11º convite da hora é recusado');

-- Mesmo e-mail: no máximo a cada 10 minutos
select public.register_invite_send(:'segunda', 'Repetido@teste.dev');
select throws_ok(format($$ select public.register_invite_send(%L, 'repetido@teste.dev') $$, :'segunda'), '54000', null, 'mesmo e-mail duas vezes seguidas é recusado');
reset role;
update public.invite_sends set sent_at = now() - interval '11 minutes' where company_id = :'segunda';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select lives_ok(format($$ select public.register_invite_send(%L, 'repetido@teste.dev') $$, :'segunda'), 'depois de 10 minutos o reenvio passa');
select throws_ok($$ select count(*) from public.invite_sends $$, '42501', null, 'o cliente não lê a tabela de envios');

reset role;
select * from finish();
rollback;
