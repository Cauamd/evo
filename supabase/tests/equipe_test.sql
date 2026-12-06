-- company_team: só o dono vê a equipe (com e-mail). Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'ana@teste.dev', now(), '{"name": "Ana Souza"}'),
  ('cccccccc-0000-0000-0000-00000000000c', 'sara@teste.dev', now(), '{"name": "Sara Lima"}'),
  ('dddddddd-0000-0000-0000-00000000000d', 'xuxa@teste.dev', now(), '{}');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-00000000000a", "role": "authenticated"}';
select lives_ok($$ select public.create_company('Loja da Ana') $$, 'Ana cria a empresa');
insert into public.company_invites (company_id, email, role)
  values ((select id from public.companies limit 1), 'sara@teste.dev', 'staff');
reset role;
create temp table inv as select id, company_id from public.company_invites limit 1;
grant select on inv to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub": "cccccccc-0000-0000-0000-00000000000c", "role": "authenticated"}';
select lives_ok($$ select public.accept_invite((select id from inv)) $$, 'Sara aceita o convite');
select is((select count(*)::int from public.company_team((select company_id from inv))), 0, 'funcionário não vê a equipe');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is((select count(*)::int from public.company_team((select company_id from inv))), 2, 'dono vê os 2 membros');
select is(
  (select array_agg(email order by email) from public.company_team((select company_id from inv))),
  array['ana@teste.dev', 'sara@teste.dev'], 'a lista traz os e-mails'
);
select is((select role from public.company_team((select company_id from inv)) limit 1), 'owner', 'o dono vem primeiro');
select is((select name from public.company_team((select company_id from inv)) where email = 'sara@teste.dev'), 'Sara Lima', 'traz o nome');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub": "dddddddd-0000-0000-0000-00000000000d", "role": "authenticated"}';
select is((select count(*)::int from public.company_team((select company_id from inv))), 0, 'quem é de fora não vê a equipe');
reset role;

set local role anon;
select throws_ok($$ select * from public.company_team('00000000-0000-0000-0000-000000000000') $$, '42501', null, 'anônimo não executa');
reset role;

select * from finish();
rollback;
