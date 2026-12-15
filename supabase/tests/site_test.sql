-- F4 T10: Meu site. Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-000000000c01', 'dona-site@teste.dev', now()),
  ('aaaaaaaa-0000-0000-0000-000000000c02', 'outra-site@teste.dev', now());

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000c01", "role": "authenticated"}';
select public.create_company('Café do Porto', null, null, array['customers', 'products', 'stock', 'sales']) as empresa \gset
insert into public.products (company_id, kind, name, unit, price_cents) values (:'empresa', 'product', 'Café coado', 'un', 800) returning id as cafe \gset
insert into public.products (company_id, kind, name, unit, price_cents, active) values (:'empresa', 'product', 'Bolo antigo', 'un', 1200, false) returning id as bolo \gset

select lives_ok(format($$ select public.save_site(%L, 'Cafe-do-Porto', 'sabor', %L) $$, :'empresa',
  jsonb_build_object('name', 'Café do Porto', 'slogan', 'O melhor café da rua', 'whatsapp', '(11) 98765-4321',
    'featured', jsonb_build_array(:'cafe', :'bolo'), 'contact_form', true, 'show_map', true,
    'gallery', jsonb_build_array('https://evil.example/x.png'), 'segredo', 'não guarda'))), 'o dono salva o site');
select is((select slug from public.sites where company_id = :'empresa'), 'cafe-do-porto', 'endereço em minúsculas');
select is((select content -> 'featured' from public.sites where company_id = :'empresa'), jsonb_build_array(:'cafe'), 'só produto ativo em destaque');
select ok(not (select content ? 'segredo' from public.sites where company_id = :'empresa'), 'campo desconhecido não é guardado');
select is((select jsonb_array_length(content -> 'gallery') from public.sites where company_id = :'empresa'), 0, 'foto de fora do Evo não entra na galeria');
select throws_ok(format($$ select public.save_site(%L, 'admin', 'sabor', '{}') $$, :'empresa'), '22023', null, 'endereço reservado é recusado');

-- Antes de publicar, ninguém vê
set local role anon;
select is(public.public_site('cafe-do-porto'), null::jsonb, 'site não publicado não aparece');
set local role authenticated;
select public.set_site_published(:'empresa', true);
set local role anon;
select is(public.public_site('cafe-do-porto') -> 'content' ->> 'slogan', 'O melhor café da rua', 'publicado aparece');
select ok(not (public.public_site('cafe-do-porto')::text ~ '(company_id|cost|stock)'), 'sem dados internos');

-- Formulário de contato
select lives_ok($$ select public.submit_site_lead('cafe-do-porto', 'Marina', '(14) 99777-1200', 'Vocês entregam?') $$, 'visitante manda mensagem');
select throws_ok($$ select public.submit_site_lead('cafe-do-porto', 'M', '1', '') $$, '22023', null, 'mensagem incompleta é recusada');
reset role;
select ok(exists (select 1 from public.notifications where company_id = :'empresa' and kind = 'site_lead'), 'aviso no sino');

-- Outra pessoa não mexe
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000c02", "role": "authenticated"}';
select throws_ok(format($$ select public.set_site_published(%L, false) $$, :'empresa'), '42501', null, 'quem não é dono não tira o site do ar');

select * from finish();
rollback;
