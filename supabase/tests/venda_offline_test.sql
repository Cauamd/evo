-- Venda feita sem internet: create_sale guarda a hora do aparelho (sold_at) até 7 dias para trás,
-- nunca no futuro, e o reenvio com o mesmo id não duplica. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000a1', 'off@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select public.create_company('Loja Offline') as empresa \gset

insert into public.products (id, company_id, kind, name, unit, price_cents, track_stock)
values ('44444444-0000-0000-0000-000000000001', :'empresa', 'product', 'Ecobag', 'un', 2500, false);

-- Venda de 3 dias atrás: aceita com a hora do aparelho
select now() - interval '3 days' as tres_dias \gset
select is(
  (public.create_sale(:'empresa', format('{"id": "55555555-0000-0000-0000-000000000001", "sold_at": "%s", "items": [{"product_id": "44444444-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 2500}], "payments": [{"method": "pix", "amount_cents": 2500}]}', :'tres_dias')::jsonb) ->> 'number')::int,
  1, 'venda offline entra'
);
select is(
  (select sold_at from public.sales where id = '55555555-0000-0000-0000-000000000001'),
  :'tres_dias'::timestamptz, 'data de 3 dias atrás é aceita como veio'
);
select is(
  (select notes from public.sales where id = '55555555-0000-0000-0000-000000000001'),
  null, 'data aceita não ganha observação'
);
select is(
  public.create_sale(:'empresa', format('{"id": "55555555-0000-0000-0000-000000000001", "sold_at": "%s", "items": [{"product_id": "44444444-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 2500}], "payments": [{"method": "pix", "amount_cents": 2500}]}', :'tres_dias')::jsonb) ->> 'duplicate',
  'true', 'reenvio da fila não duplica'
);

-- Data no futuro vira agora
select public.create_sale(:'empresa', '{"id": "55555555-0000-0000-0000-000000000002", "sold_at": "2999-01-01T00:00:00Z", "items": [{"product_id": "44444444-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 2500}], "payments": [{"method": "pix", "amount_cents": 2500}]}');
select ok(
  (select sold_at <= now() and sold_at > now() - interval '1 minute' from public.sales where id = '55555555-0000-0000-0000-000000000002'),
  'hora no futuro vira agora'
);

-- Data de 10 dias atrás vira hoje, com a data original na observação
select now() - interval '10 days' as dez_dias \gset
select to_char(:'dez_dias'::timestamptz at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') as dez_dias_br \gset
select public.create_sale(:'empresa', format('{"id": "55555555-0000-0000-0000-000000000003", "sold_at": "%s", "notes": "Fechado no balcão", "items": [{"product_id": "44444444-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 2500}], "payments": [{"method": "pix", "amount_cents": 2500}]}', :'dez_dias')::jsonb);
select ok(
  (select sold_at > now() - interval '1 minute' from public.sales where id = '55555555-0000-0000-0000-000000000003'),
  'venda de 10 dias atrás vale hoje'
);
select is(
  (select notes from public.sales where id = '55555555-0000-0000-0000-000000000003'),
  E'Fechado no balcão\nVenda feita em ' || :'dez_dias_br' || ' (registrada depois)',
  'a data original vai na observação, junto com a observação do usuário'
);
select is((select count(*)::int from public.sales), 3, 'três vendas, sem duplicata');

-- Data inválida dá erro de dados, não erro interno
select throws_ok(
  format($$ select public.create_sale(%L, '{"sold_at": "ontem", "items": [{"product_id": "44444444-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 2500}], "payments": [{"method": "pix", "amount_cents": 2500}]}') $$, :'empresa'),
  '22023', 'Dados da venda inválidos.', 'data inválida é recusada'
);

-- O limite de vendas do mês não é burlado com data antiga (Essencial: 15 por mês)
reset role;
update public.subscriptions set trial_ends_at = (now() at time zone 'America/Sao_Paulo')::date - 1 where company_id = :'empresa';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select is(public.current_plan(:'empresa'), 'essencial', 'teste vencido: Essencial (15 vendas por mês)');
select lives_ok(
  format($$ select public.create_sale(%L, jsonb_build_object('id', gen_random_uuid(), 'items', '[{"product_id": "44444444-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 2500}]'::jsonb, 'payments', '[{"method": "pix", "amount_cents": 2500}]'::jsonb)) from generate_series(1, 12) $$, :'empresa'),
  'preenche até o limite do mês'
);
select throws_ok(
  format($$ select public.create_sale(%L, jsonb_build_object('id', gen_random_uuid(), 'sold_at', now() - interval '40 days', 'items', '[{"product_id": "44444444-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 2500}]'::jsonb, 'payments', '[{"method": "pix", "amount_cents": 2500}]'::jsonb)) $$, :'empresa'),
  '53400', null, 'data de 40 dias atrás não escapa do limite do mês'
);

-- Corrida: o mesmo id enviado de novo devolve a venda existente
select is(
  public.create_sale(:'empresa', '{"id": "55555555-0000-0000-0000-000000000002", "items": [{"product_id": "44444444-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 2500}], "payments": [{"method": "pix", "amount_cents": 2500}]}') ->> 'duplicate',
  'true', 'mesmo id de novo, mesmo no limite, devolve a venda existente'
);

reset role;
select * from finish();
rollback;
