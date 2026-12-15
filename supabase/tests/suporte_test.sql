-- F4 T12: Suporte e implantação. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

-- Horas úteis (America/Sao_Paulo, sem horário de verão)
select is(public.add_business_hours('2026-12-18 17:00-03'::timestamptz, 2), '2026-12-21 10:00-03'::timestamptz, 'sexta 17h + 2h úteis = segunda 10h');
select is(public.add_business_hours('2026-12-16 07:30-03'::timestamptz, 2), '2026-12-16 11:00-03'::timestamptz, 'antes das 9h começa às 9h');
select is(public.add_business_hours('2026-12-19 12:00-03'::timestamptz, 8), '2026-12-21 17:00-03'::timestamptz, 'sábado conta a partir de segunda');
select is(public.add_business_hours('2026-12-16 15:00-03'::timestamptz, 24), '2026-12-21 12:00-03'::timestamptz, '24h úteis atravessam o fim de semana');

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, raw_app_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000e01', 'dona-sup@teste.dev', now(), '{}', '{}'),
  ('aaaaaaaa-0000-0000-0000-000000000e02', 'func-sup@teste.dev', now(), '{}', '{}'),
  ('aaaaaaaa-0000-0000-0000-000000000e03', 'outra-sup@teste.dev', now(), '{}', '{}'),
  ('aaaaaaaa-0000-0000-0000-000000000e04', 'equipe-sup@evo.dev', now(), '{}', '{"role": "evo_admin"}');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000e01", "role": "authenticated"}';
select public.create_company('Loja Suporte', null, null, array['customers', 'products', 'stock', 'sales']) as empresa \gset
select (public.open_support_ticket(:'empresa', 'Recibo sem logo', 'O recibo antigo não mostra o logo novo.') ->> 'id') as chamado \gset

select is((select response_hours from public.support_tickets where id = :'chamado'), 2, 'no teste (Deluxe) o prazo é de 2h úteis');
select ok((select due_at > created_at from public.support_tickets where id = :'chamado'), 'com prazo calculado');
select is((select number from public.support_tickets where id = :'chamado'), 1, 'número sequencial por empresa');
select throws_ok(format($$ select public.open_support_ticket(%L, 'Oi', 'curto') $$, :'empresa'), '23514', null, 'descrição curta é recusada');

-- Funcionário vê só o que abriu
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-000000000e02', 'staff');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000e02", "role": "authenticated"}';
select is((select count(*)::int from public.support_tickets), 0, 'funcionário não vê o chamado do dono');
select throws_ok(format($$ select public.request_training(%L, current_date + 3, '10:00') $$, :'empresa'), '42501', null, 'funcionário não pede treinamento');

-- Outra empresa não vê
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000e03", "role": "authenticated"}';
select is((select count(*)::int from public.support_tickets), 0, 'outra pessoa não vê chamados');
select throws_ok(format($$ select public.reply_support_ticket(%L, 'oi') $$, :'chamado'), 'P0002', null, 'nem responde');

-- Usuário comum não entra na fila do /admin
select throws_ok($$ select * from public.admin_support_queue() $$, '42501', null, 'fila só para a equipe do Evo');

-- Equipe do Evo (aal2) responde e o dono recebe aviso
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000e04", "role": "authenticated", "aal": "aal2", "app_metadata": {"role": "evo_admin"}}';
select ok(exists (select 1 from public.admin_support_queue() where id = :'chamado'), 'chamado na fila do /admin');
select public.admin_reply_ticket(:'chamado', 'Os recibos novos já saem com o logo.');
reset role;
select is((select status from public.support_tickets where id = :'chamado'), 'answered', 'chamado respondido');
select ok(exists (select 1 from public.notifications where company_id = :'empresa' and kind = 'support_reply'), 'aviso no sino do cliente');
select ok((select count(*) from public.admin_access_logs where action in ('support_list', 'support_reply')) >= 2, 'acesso registrado');

select * from finish();
rollback;
