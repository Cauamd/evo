-- F4 T7: Cobranças pelo Asaas (sem rede: o que as Edge Functions chamam). Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(18);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-000000000ac1', 'dona-cob@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-000000000ac2', 'func-cob@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000ac1", "role": "authenticated"}';
select public.create_company('Loja Cobra', null, null, array['customers', 'products', 'stock', 'sales', 'cash']) as empresa \gset
insert into public.customers (company_id, name, document) values (:'empresa', 'Marina Costa', '12345678909') returning id as marina \gset
insert into public.customers (company_id, name) values (:'empresa', 'Sem Documento') returning id as semdoc \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'service', 'Corte', 'un', 7000) returning id as corte \gset
select public.create_sale(:'empresa', jsonb_build_object('customer_id', :'marina',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'corte', 'quantity', 1, 'unit_price_cents', 7000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'store_credit', 'amount_cents', 7000, 'due_date', '2027-01-10')))) ->> 'id' as venda \gset
select id as fiado from public.sale_payments where sale_id = :'venda' \gset
select public.open_cash_session(:'empresa', 0);
select (now() at time zone 'America/Sao_Paulo')::date + 3 as venc \gset

-- Sem conta ligada
select throws_ok(format($$ select public.charge_prepare(%L, %L, null, 7000, 'pix', %L) $$, :'empresa', :'marina', :'venc'), '55000', null, 'sem conta ligada não cobra');
select lives_ok(format($$ select public.gateway_connect_check(%L) $$, :'empresa'), 'o dono pode ligar a conta');

-- A Edge Function guarda a chave (service_role)
reset role;
set local role service_role;
select lives_ok(format($$ select public.gateway_save(%L, 'aaaaaaaa-0000-0000-0000-000000000ac1', 'sandbox', '$aact_hmlg_000000000000chave1234', repeat('t', 40), 'wh_1') $$, :'empresa'), 'guarda a chave no Vault');
select is((select api_key from public.gateway_secret(:'empresa')), '$aact_hmlg_000000000000chave1234', 'o service_role lê a chave');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000ac1", "role": "authenticated"}';
select is((select key_hint from public.gateway_accounts where company_id = :'empresa'), '1234', 'a tela vê só o final');
select throws_ok(format($$ select webhook_token_hash from public.gateway_accounts where company_id = %L $$, :'empresa'), '42501', null, 'o hash do token não é lido pelo cliente');
select throws_ok(format($$ select * from public.gateway_secret(%L) $$, :'empresa'), '42501', null, 'o cliente não lê a chave');
select throws_ok(format($$ select public.charge_prepare(%L, %L, null, 7000, 'pix', %L) $$, :'empresa', :'semdoc', :'venc'), '22023', null, 'cliente sem CPF/CNPJ não é cobrado');
select is((public.charge_prepare(:'empresa', :'marina', :'fiado', 7000, 'pix', :'venc') -> 'customer' ->> 'document'), '12345678909', 'prepara com os dados do cliente');
select throws_ok(format($$ select public.charge_prepare(%L, %L, %L, 7001, 'pix', %L) $$, :'empresa', :'marina', :'fiado', :'venc'), '23514', null, 'não cobra mais que o fiado');

-- A Edge Function grava a cobrança criada no Asaas
reset role;
set local role service_role;
select (public.charge_record(:'empresa', 'aaaaaaaa-0000-0000-0000-000000000ac1', jsonb_build_object(
  'customer_id', :'marina', 'sale_payment_id', :'fiado', 'amount_cents', 7000, 'method', 'pix', 'due_on', :'venc',
  'description', 'Fiado da venda', 'provider_ref', 'pay_123', 'provider_customer', 'cus_1', 'pix_code', '000201', 'link', 'https://sandbox.asaas.com/i/pay_123')) ->> 'number')::int as numero \gset
select is(:numero, 1, 'cobrança nº 1');
select throws_ok(format($$ select public.charge_record(%L, 'aaaaaaaa-0000-0000-0000-000000000ac1', jsonb_build_object('customer_id', %L, 'sale_payment_id', %L, 'amount_cents', 7000, 'method', 'pix', 'due_on', %L, 'description', 'x de novo', 'provider_ref', 'pay_124')) $$,
  :'empresa', :'marina', :'fiado', :'venc'), '23505', null, 'o mesmo fiado não tem duas cobranças em aberto');

-- Webhook
select throws_ok(format($$ select public.charge_apply_event(%L, 'errado', 'evt_1', 'PAYMENT_RECEIVED', 'pay_123') $$, :'empresa'), '42501', null, 'token errado é recusado');
select is(public.charge_apply_event(:'empresa', repeat('t', 40), 'evt_1', 'PAYMENT_RECEIVED', 'pay_123', null, 'PIX', 7000), 'paid', 'pagamento confirmado dá baixa');
select is(public.charge_apply_event(:'empresa', repeat('t', 40), 'evt_1', 'PAYMENT_RECEIVED', 'pay_123', null, 'PIX', 7000), 'duplicate', 'o mesmo evento não aplica duas vezes');
select ok((select paid_at is not null from public.sale_payments where id = :'fiado'), 'o fiado ficou quitado');
select is((select count(*)::int from public.cash_entries where company_id = :'empresa' and kind = 'receivable'), 0, 'o dinheiro do Asaas não entra na gaveta');

-- Funcionário sem permissão não vê cobranças
reset role;
insert into public.company_members (company_id, user_id, role, permissions)
  values (:'empresa', 'aaaaaaaa-0000-0000-0000-000000000ac2', 'staff', '{"screens": {"products": ["view"]}, "special": {}}');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000ac2", "role": "authenticated"}';
select is((select count(*)::int from public.charges where company_id = :'empresa'), 0, 'funcionário sem Vendas, Caixa nem Clientes não vê cobranças');

select * from finish();
rollback;
