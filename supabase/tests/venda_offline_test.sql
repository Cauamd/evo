-- Venda feita sem internet: create_sale guarda a hora do aparelho (sold_at), nunca no futuro,
-- e o reenvio com o mesmo id não duplica. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-0000000000a1', 'off@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select public.create_company('Loja Offline') as empresa \gset

insert into public.products (id, company_id, kind, name, unit, price_cents, track_stock)
values ('44444444-0000-0000-0000-000000000001', :'empresa', 'product', 'Ecobag', 'un', 2500, false);

select is(
  (public.create_sale(:'empresa', '{"id": "55555555-0000-0000-0000-000000000001", "sold_at": "2026-12-01T14:30:00-03:00", "items": [{"product_id": "44444444-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 2500}], "payments": [{"method": "pix", "amount_cents": 2500}]}') ->> 'number')::int,
  1, 'venda offline entra'
);
select is(
  (select sold_at from public.sales where id = '55555555-0000-0000-0000-000000000001'),
  '2026-12-01T14:30:00-03:00'::timestamptz, 'guarda a hora em que foi feita no aparelho'
);
select is(
  public.create_sale(:'empresa', '{"id": "55555555-0000-0000-0000-000000000001", "sold_at": "2026-12-01T14:30:00-03:00", "items": [{"product_id": "44444444-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 2500}], "payments": [{"method": "pix", "amount_cents": 2500}]}') ->> 'duplicate',
  'true', 'reenvio da fila não duplica'
);

select public.create_sale(:'empresa', '{"id": "55555555-0000-0000-0000-000000000002", "sold_at": "2999-01-01T00:00:00Z", "items": [{"product_id": "44444444-0000-0000-0000-000000000001", "quantity": 1, "unit_price_cents": 2500}], "payments": [{"method": "pix", "amount_cents": 2500}]}');
select ok(
  (select sold_at <= now() from public.sales where id = '55555555-0000-0000-0000-000000000002'),
  'hora no futuro vira agora'
);
select is((select count(*)::int from public.sales), 2, 'duas vendas, sem duplicata');

reset role;
select * from finish();
rollback;
