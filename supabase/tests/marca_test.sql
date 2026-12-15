-- F4 T9: Marca própria. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-000000000b91', 'dona-marca@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-000000000b92', 'func-marca@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000b91", "role": "authenticated"}';
select public.create_company('Loja Marca', null, null, array['customers', 'products', 'stock', 'sales']) as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'service', 'Corte', 'un', 5000) returning id as corte \gset
select public.create_sale(:'empresa', jsonb_build_object(
  'items', jsonb_build_array(jsonb_build_object('product_id', :'corte', 'quantity', 1, 'unit_price_cents', 5000)),
  'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 5000)))) ->> 'id' as venda \gset

select lives_ok(format($$ select public.set_company_brand(%L, '{"primary": "#1F7A4D", "secondary": "#e0b341", "theme": "claro", "font": "serifa", "corners": "reto", "density": "compacta", "business_name": " Barbearia Verde ", "business": {"doc": "12.345.678/0001-90", "address": "Rua A, 1", "phone": "(11) 98765-4321", "receipt_footer": "Volte sempre", "thanks": "Obrigado!"}}') $$, :'empresa'), 'o dono salva a marca');
select is((select brand ->> 'primary' from public.companies where id = :'empresa'), '#1f7a4d', 'cor guardada em minúsculas');
select is((select brand ->> 'business_name' from public.companies where id = :'empresa'), 'Barbearia Verde', 'nome sem espaços nas pontas');
select throws_ok(format($$ select public.set_company_brand(%L, '{"primary": "verde", "secondary": "#e0b341", "theme": "evo", "font": "evo", "corners": "reto", "density": "compacta"}') $$, :'empresa'), '22023', null, 'cor fora do formato é recusada');
select ok(exists (select 1 from public.audit_logs where company_id = :'empresa' and action = 'brand.update'), 'fica no registro de alterações');

-- Funcionário não muda a marca
reset role;
insert into public.company_members (company_id, user_id, role) values (:'empresa', 'aaaaaaaa-0000-0000-0000-000000000b92', 'staff');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000b92", "role": "authenticated"}';
select throws_ok(format($$ select public.reset_company_brand(%L) $$, :'empresa'), '42501', null, 'funcionário não muda a marca');

-- Recibo público com a marca, sem dados internos
reset role;
select receipt_token as token from public.sales where id = :'venda' \gset
set local role anon;
select is(public.public_receipt(:'token') -> 'brand' ->> 'primary', '#1f7a4d', 'recibo público leva a cor');
select is(public.public_receipt(:'token') -> 'brand' ->> 'receipt_footer', 'Volte sempre', 'e o rodapé');
select throws_ok(format($$ select public.company_public_brand(%L) $$, :'empresa'), '42501', null, 'a função da marca não é chamada direto');

-- Fora do plano, volta ao padrão Evo
reset role;
update public.subscriptions set trial_ends_at = (now() at time zone 'America/Sao_Paulo')::date - 1 where company_id = :'empresa';
set local role anon;
select is(public.public_receipt(:'token') -> 'brand', 'null'::jsonb, 'sem o plano, o recibo usa o padrão Evo');

select * from finish();
rollback;
