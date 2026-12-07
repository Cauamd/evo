-- T7: painel admin do Evo. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data) values
  ('aaaaaaaa-0000-0000-0000-0000000000c1', 'dono-adm@teste.dev', now(), '{}'),
  ('aaaaaaaa-0000-0000-0000-0000000000c2', 'equipe@evo.dev', now(), '{"role": "evo_admin"}');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c1", "role": "authenticated", "aal": "aal2"}';
select public.create_company('Loja Suporte') as empresa \gset

-- Cliente comum, mesmo com 2FA, não é admin
select ok(not public.is_evo_admin(), 'usuário comum não é admin');
select throws_ok($$ select * from public.admin_list_companies() $$, '42501', null, 'usuário comum não lista contas');
select throws_ok(format($$ select public.admin_set_module(%L, 'funnel', true) $$, :'empresa'), '42501', null,
  'usuário comum não usa admin_set_module');
select throws_ok($$ select count(*) from public.admin_access_logs $$, '42501', null, 'ninguém lê o registro direto');

-- Admin sem segundo fator
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c2", "role": "authenticated", "aal": "aal1", "app_metadata": {"role": "evo_admin"}}';
select ok(not public.is_evo_admin(), 'admin sem 2FA não passa');
select throws_ok(format($$ select public.admin_company_detail(%L) $$, :'empresa'), '42501', null, 'admin sem 2FA não vê a ficha');

-- Admin com 2FA
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c2", "role": "authenticated", "aal": "aal2", "app_metadata": {"role": "evo_admin"}}';
select ok(public.is_evo_admin(), 'admin com 2FA passa');
select is((select owner_email from public.admin_list_companies('suporte') where id = :'empresa'), 'dono-adm@teste.dev',
  'lista mostra a conta e o e-mail do dono');
select is((select count(*)::int from public.admin_list_companies('dono-adm@')), 1, 'busca pelo e-mail do dono');
select is(public.admin_company_detail(:'empresa') -> 'members' -> 0 ->> 'role', 'owner', 'ficha mostra os membros');
select throws_ok(format($$ select public.admin_set_module(%L, 'products', false) $$, :'empresa'), '23514', null,
  'admin respeita dependências ao desligar');
select lives_ok(format($$ select public.admin_set_module(%L, 'funnel', true) $$, :'empresa'), 'admin liga módulo');
reset role;
select ok(exists (select 1 from public.company_modules where company_id = :'empresa' and module_key = 'funnel'),
  'módulo ficou ligado');
set local role authenticated;
select is(
  (select array_agg(action order by id) from public.admin_access_log(:'empresa')),
  array['view_company', 'set_module']::text[],
  'registro guarda o que o admin viu e mudou na conta'
);
select is((select count(*)::int from public.admin_access_log() where action = 'list_companies'), 2, 'buscas também ficam no registro');

-- Dono continua mudando módulos pelo caminho dele
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000c1", "role": "authenticated"}';
select lives_ok(format($$ select public.set_company_module(%L, 'funnel', false) $$, :'empresa'), 'dono ainda desliga módulo');

reset role;
select * from finish();
rollback;
