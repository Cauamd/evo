-- F3 T5: dispensar avisos e voltar quando o texto muda. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000f1', 'dona-av@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-0000000000f2', 'outra-av@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f1", "role": "authenticated"}';
select public.create_company('Loja Avisos') as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents, min_stock) values (:'empresa', 'product', 'Caneca', 'un', 3500, 5) returning id as caneca \gset
select public.set_initial_stock(:'caneca', 3);
select public.refresh_notifications(:'empresa');
select is((select count(*)::int from public.notifications where company_id = :'empresa' and dismissed_at is null), 1, 'um aviso de estoque');

select id as aviso from public.notifications where company_id = :'empresa' \gset
select public.dismiss_notifications(:'empresa', array[:'aviso'::uuid]);
select is((select count(*)::int from public.notifications where company_id = :'empresa' and dismissed_at is null), 0, 'dispensado');
select public.refresh_notifications(:'empresa');
select is((select count(*)::int from public.notifications where company_id = :'empresa' and dismissed_at is null), 0, 'continua dispensado ao atualizar');

select public.restore_notifications(:'empresa', array[:'aviso'::uuid]);
select is((select count(*)::int from public.notifications where company_id = :'empresa' and dismissed_at is null), 1, 'desfazer traz de volta');

select public.dismiss_notifications(:'empresa');
select is((select count(*)::int from public.notifications where company_id = :'empresa' and dismissed_at is null), 0, 'limpar tudo');

-- Estoque muda: o aviso volta
select public.adjust_stock(:'caneca', -1, 'adjustment', 'loss');
select public.refresh_notifications(:'empresa');
select is((select count(*)::int from public.notifications where company_id = :'empresa' and dismissed_at is null), 1, 'saldo mudou: aviso volta');

set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000f2", "role": "authenticated"}';
select throws_ok(format($$ select public.dismiss_notifications(%L) $$, :'empresa'), '42501', null, 'estranho não dispensa');
select throws_ok(format($$ select public.restore_notifications(%L, array[%L::uuid]) $$, :'empresa', :'aviso'), '42501', null, 'estranho não restaura');

select * from finish();
rollback;
