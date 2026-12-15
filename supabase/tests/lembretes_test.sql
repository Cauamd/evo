-- F4 T8: Lembretes de cobrança (fila com wa.me). Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-000000000ad1', 'dona-lem@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-000000000ad2', 'func-lem@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000ad1", "role": "authenticated"}';
select public.create_company('Loja Lembra', null, null, array['customers', 'products', 'stock', 'sales']) as empresa \gset
insert into public.customers (company_id, name, phone) values (:'empresa', 'Joana Lima', '11987654321') returning id as joana \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'service', 'Corte', 'un', 5000) returning id as corte \gset
select (now() at time zone 'America/Sao_Paulo')::date as hoje \gset
-- Fiado que vence hoje: o lembrete "no dia" (09:00) e o "antes" (2 dias atrás) já passaram da hora ou são de hoje.
select public.create_sale(:'empresa', jsonb_build_object('customer_id', :'joana',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'corte', 'quantity', 1, 'unit_price_cents', 5000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'store_credit', 'amount_cents', 5000, 'due_date', :'hoje')))) ->> 'id' as venda \gset
select id as fiado from public.sale_payments where sale_id = :'venda' \gset

-- Regras: tudo no horário 00:00 para o teste não depender da hora em que roda.
select lives_ok(format($$ select public.set_reminder_settings(%L, '{"enabled": true, "days_before": 2, "on_due": true, "days_after": 3, "send_at": "00:00", "templates": {"due": "Oi, {cliente}! Hoje vence {valor}."}}') $$, :'empresa'), 'o dono salva as regras');
select is((select count(*)::int from public.reminder_queue where company_id = :'empresa' and status = 'pending'), 3, 'antes, no dia e depois na fila');
select is((select count(*)::int from public.reminders_today(:'empresa')), 2, 'hoje: o de antes (atrasado) e o do dia');
select is((select amount_cents from public.reminders_today(:'empresa') where kind = 'due'), 5000::bigint, 'com o valor que falta');
select throws_ok(format($$ select public.set_reminder_settings(%L, '{"enabled": true, "days_before": 40, "on_due": true, "days_after": 3, "send_at": "09:00"}') $$, :'empresa'), '22023', null, 'regra fora do limite é recusada');

-- Enviar e pular
select id as lem_dia from public.reminder_queue where company_id = :'empresa' and kind = 'due' \gset
select id as lem_antes from public.reminder_queue where company_id = :'empresa' and kind = 'before' \gset
select public.set_reminder_status(:'lem_dia', 'sent');
select public.set_reminder_status(:'lem_antes', 'skipped');
select is((select status from public.reminders_today(:'empresa') where id = :'lem_dia'), 'sent', 'enviado aparece como enviado hoje');
select ok(not exists (select 1 from public.reminders_today(:'empresa') where id = :'lem_antes'), 'pulado não volta para a fila');

-- Pausar o cliente tira o que falta
select public.set_customer_reminders_paused(:'joana', true);
select is((select count(*)::int from public.reminder_queue where company_id = :'empresa' and status = 'pending'), 0, 'cliente pausado: nada pendente');
select public.set_customer_reminders_paused(:'joana', false);

-- Quitado: sai da fila
select public.receive_payment(:'fiado', 5000, 'pix');
select is((select count(*)::int from public.reminders_today(:'empresa') where status = 'pending'), 0, 'fiado quitado sai da fila');

-- Aviso no sino (cron)
reset role;
update public.sale_payments set paid_at = null where id = :'fiado';
delete from public.receivable_payments where sale_payment_id = :'fiado';
update public.reminder_queue set status = 'pending', sent_at = null where company_id = :'empresa';
select ok(public.reminders_tick() >= 1, 'o cron conta os lembretes da hora');
select ok(exists (select 1 from public.notifications where company_id = :'empresa' and kind = 'reminder_due'), 'e avisa no sino');

-- Funcionário sem Vendas, Caixa nem Clientes não vê a fila
insert into public.company_members (company_id, user_id, role, permissions)
  values (:'empresa', 'aaaaaaaa-0000-0000-0000-000000000ad2', 'staff', '{"screens": {"products": ["view"]}, "special": {}}');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000ad2", "role": "authenticated"}';
select throws_ok(format($$ select * from public.reminders_today(%L) $$, :'empresa'), '42501', null, 'funcionário sem acesso não vê a fila');

select * from finish();
rollback;
