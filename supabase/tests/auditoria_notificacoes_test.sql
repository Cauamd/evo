-- F2 T6: auditoria (só o dono lê) e avisos de estoque baixo e fiado. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(30);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-0000000000b1', 'dona-aud@teste.dev', now(), '{"name": "Dona Aud"}'),
  ('aaaaaaaa-0000-0000-0000-0000000000b2', 'func-aud@teste.dev', now(), '{}'),
  ('aaaaaaaa-0000-0000-0000-0000000000b3', 'outra-aud@teste.dev', now(), '{}');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b1", "role": "authenticated"}';
select public.create_company('Loja Auditoria') as empresa \gset
insert into public.customers (company_id, name) values (:'empresa', 'Maria Souza') returning id as maria \gset
insert into public.products (company_id, kind, name, unit, price_cents, cost_cents, min_stock)
values (:'empresa', 'product', 'Caneca', 'un', 3500, 1000, 5) returning id as caneca \gset
select public.set_initial_stock(:'caneca', 10);

-- Auditoria
select is((select count(*)::int from public.audit_logs where action = 'product.price'), 0, 'cadastro novo não é alteração de preço');
update public.products set price_cents = 4000 where id = :'caneca';
select is((select (detail ->> 'price_before')::int || '>' || (detail ->> 'price_after')::int from public.audit_logs where action = 'product.price'), '3500>4000', 'registra preço antes e depois');
update public.products set name = 'Caneca G' where id = :'caneca';
select is((select count(*)::int from public.audit_logs where action = 'product.price'), 1, 'mudar só o nome não registra');

select public.adjust_stock(:'caneca', -2, 'adjustment', 'loss', 'caiu no chão');
select is((select detail ->> 'reason' from public.audit_logs where action = 'stock.adjust'), 'loss', 'ajuste de estoque registrado');
select is((select (detail ->> 'name') || ' ' || (detail ->> 'unit') from public.audit_logs where action = 'stock.adjust'), 'Caneca G un', 'ajuste guarda nome e unidade');

select public.create_sale(:'empresa', jsonb_build_object('customer_id', :'maria',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 4000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 4000)))) ->> 'id' as venda \gset
select is((select count(*)::int from public.audit_logs where action = 'sale.cancel'), 0, 'vender não é cancelar');
select public.cancel_sale(:'venda', 'Cliente desistiu');
select is((select detail ->> 'reason' from public.audit_logs where action = 'sale.cancel'), 'Cliente desistiu', 'cancelamento registrado com o motivo');

select public.set_company_settings(:'empresa', '{"permissions": {"see_costs": true}}'::jsonb);
select is((select count(*)::int from public.audit_logs where action = 'settings.permissions'), 1, 'mudança de permissões registrada');
select is((select count(*)::int from public.audit_logs where action = 'module.toggle'), 0, 'configuração inicial de módulos não polui o registro');

-- Regra de venda sem estoque (issue #116): só registra quando o valor efetivo muda
select is((select count(*)::int from public.audit_logs where action = 'settings.stock_policy'), 0, 'mudar só permissões não registra a regra de estoque');
select public.set_company_settings(:'empresa', '{"stock_policy": "warn"}'::jsonb);
select is((select count(*)::int from public.audit_logs where action = 'settings.stock_policy'), 0, 'gravar o padrão (avisar) sem mudar não registra');
select public.set_company_settings(:'empresa', '{"stock_policy": "block"}'::jsonb);
select is((select (detail ->> 'before') || '>' || (detail ->> 'after') from public.audit_logs where action = 'settings.stock_policy'), 'warn>block', 'bloquear a venda registra antes e depois');
select public.set_company_settings(:'empresa', '{"stock_policy": "block"}'::jsonb);
select is((select count(*)::int from public.audit_logs where action = 'settings.stock_policy'), 1, 'repetir o mesmo valor não duplica');
select public.set_company_settings(:'empresa', '{"stock_policy": "warn"}'::jsonb);
select is((select count(*)::int from public.audit_logs where action = 'settings.stock_policy'), 2, 'voltar para avisar também registra');

select is((select user_name from public.audit_entries(:'empresa') where action = 'sale.cancel'), 'Dona Aud', 'mostra o nome de quem fez');
select ok((select id from public.audit_entries(:'empresa', 1)) is not null, 'limite da lista');

-- Quem não é dono não lê, nem grava
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-0000000000b2', 'staff');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b2", "role": "authenticated"}';
select is((select count(*)::int from public.audit_logs), 0, 'funcionário não lê o registro');
select throws_ok(format($$ select * from public.audit_entries(%L) $$, :'empresa'), '42501', null, 'funcionário não abre a lista');
select throws_ok(format($$ insert into public.audit_logs (company_id, action) values (%L, 'x.fake') $$, :'empresa'), '42501', null, 'ninguém grava direto');

-- Avisos: caneca tem 10 − 2 − 1 + 1 (cancelamento devolve) = 8, mínimo 5
select public.refresh_notifications(:'empresa');
select is((select count(*)::int from public.notifications where kind = 'stock_low'), 0, 'estoque acima do mínimo não avisa');
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b1", "role": "authenticated"}';
select public.adjust_stock(:'caneca', -4, 'adjustment', 'loss', 'sumiram');
select public.refresh_notifications(:'empresa');
select is((select title from public.notifications where kind = 'stock_low'), 'Falta pouco: Caneca G (4 em estoque)', 'avisa estoque baixo');
select public.refresh_notifications(:'empresa');
select is((select count(*)::int from public.notifications where kind = 'stock_low'), 1, 'chamar de novo não duplica');
select public.mark_notifications_read(:'empresa');
select ok((select read_at is not null from public.notifications where kind = 'stock_low'), 'marcado como lido');
select public.refresh_notifications(:'empresa');
select ok((select read_at is not null from public.notifications where kind = 'stock_low'), 'continua lido enquanto nada muda');
select public.adjust_stock(:'caneca', 10, 'adjustment', 'other', 'chegou compra');
select public.refresh_notifications(:'empresa');
select is((select count(*)::int from public.notifications where kind = 'stock_low'), 0, 'repôs: o aviso some');

-- Fiado vencendo
select public.create_sale(:'empresa', jsonb_build_object('customer_id', :'maria',
  'items', jsonb_build_array(jsonb_build_object('product_id', :'caneca', 'quantity', 1, 'unit_price_cents', 4000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'store_credit', 'amount_cents', 4000, 'due_date', ((now() at time zone 'America/Sao_Paulo')::date - 2)::text)))) ->> 'id' as v2 \gset
select public.refresh_notifications(:'empresa');
select is((select title from public.notifications where kind = 'receivable_due'), 'Fiado de Maria, R$ 40,00 venceu há 2 dias', 'avisa fiado vencido');
select id as fiado from public.sale_payments where sale_id = :'v2' \gset
select public.receive_payment(:'fiado', 4000, 'pix');
select public.refresh_notifications(:'empresa');
select is((select count(*)::int from public.notifications where kind = 'receivable_due'), 0, 'fiado quitado: o aviso some');

-- Entrada manual de estoque também é auditada (D4); a compra recebida continua de fora
select public.adjust_stock(:'caneca', 5, 'entry', null, 'nota 1234');
select is((select count(*)::int from public.audit_logs where action = 'stock.adjust' and detail ->> 'kind' = 'entry'), 1, 'entrada manual auditada');
select is((select (detail ->> 'quantity')::numeric from public.audit_logs where action = 'stock.adjust' and detail ->> 'kind' = 'entry'), 5::numeric, 'entrada guarda a quantidade');

-- Outra empresa não vê nada
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000b3", "role": "authenticated"}';
select throws_ok(format($$ select public.refresh_notifications(%L) $$, :'empresa'), '42501', null, 'outra empresa não atualiza os avisos');

select * from finish();
rollback;
