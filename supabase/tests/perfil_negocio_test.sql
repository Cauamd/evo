-- F3 T4: perfil do negócio. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000a8', 'dona-perfil@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000a9', 'outra-perfil@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a8", "role": "authenticated"}';
select public.create_company('Oficina Perfil', null, 'repair') as empresa \gset

select is((select segment from public.companies where id = :'empresa'), 'repair', 'novo tipo de negócio vale');
select lives_ok(format($$ update public.companies set sales_channels = array['counter', 'social'], pains = array['stock'], team_size = '1-3', customer_term = 'cliente', profile_done_at = now() where id = %L $$, :'empresa'), 'dono grava o perfil');
select throws_ok(format($$ update public.companies set sales_channels = array['teletransporte'] where id = %L $$, :'empresa'), '23514', null, 'canal desconhecido não vale');
select throws_ok(format($$ update public.companies set team_size = 'enorme' where id = %L $$, :'empresa'), '23514', null, 'tamanho de time inválido');

set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a9", "role": "authenticated"}';
update public.companies set team_size = 'solo' where id = :'empresa';
select is((select team_size from public.companies where id = :'empresa'), null, 'estranho não altera (nem lê) a empresa');

select * from finish();
rollback;
