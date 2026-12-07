-- Isolamento entre empresas, perfis e módulos (Fase 0). Rodar com: supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select no_plan();

-- Auxiliar do teste: executa um comando e devolve quantas linhas ele alterou (desfeito no rollback).
create function public.linhas_afetadas(p_sql text) returns int
language plpgsql as $$
declare n int;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Usuários: Ana (dona da empresa A), Bruno (dono da B), Sara (funcionária, será convidada para A),
-- Xuxa (sem empresa), Paulo (e-mail não confirmado).
insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'ana@teste.dev', now()),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'bruno@teste.dev', now()),
  ('cccccccc-0000-0000-0000-00000000000c', 'sara@teste.dev', now()),
  ('dddddddd-0000-0000-0000-00000000000d', 'xuxa@teste.dev', now()),
  ('eeeeeeee-0000-0000-0000-00000000000e', 'paulo@teste.dev', null);

-- RLS ligado em todas as tabelas do schema public, sem exceção.
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity), 0,
  'toda tabela do schema public tem RLS ligado'
);

-- Anônimo não chega em nada.
set local role anon;
select throws_ok($$ select * from public.companies $$, '42501', null, 'anônimo não lê empresas');
select throws_ok($$ select public.create_company('Empresa Anon') $$, '42501', null, 'anônimo não cria empresa');
reset role;

-- Ana cria a empresa A (módulos padrão do MVP).
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-00000000000a", "role": "authenticated"}';
select lives_ok($$ select public.create_company('Loja da Ana', '529.982.247-25', 'commerce') $$, 'Ana cria a empresa A');
select is((select count(*)::int from public.companies), 1, 'Ana vê a própria empresa');
select is((select document from public.companies), '52998224725', 'documento é guardado só com números');
select is((select count(*)::int from public.company_modules), 5, 'empresa nasce com os 5 módulos do MVP');
select is(
  (select array_agg(module_key order by module_key) from public.company_modules),
  array['customer_history', 'customers', 'products', 'sales', 'stock'],
  'módulos padrão corretos'
);
select is(
  (select role from public.company_members where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 'owner',
  'quem cria vira dono'
);
select throws_ok(
  $$ select public.create_company('X', null, null, array['sales']) $$, '22023', null,
  'create_company recusa Vendas sem Produtos'
);
select throws_ok(
  $$ select public.create_company('Empresa Z', null, null, array['inexistente']) $$, '22023', null,
  'create_company recusa módulo desconhecido'
);
select throws_ok(
  $$ insert into public.companies (name) values ('Direto') $$, '42501', null,
  'cliente não faz INSERT direto em companies'
);
reset role;

-- Bruno cria a empresa B.
set local role authenticated;
set local request.jwt.claims = '{"sub": "bbbbbbbb-0000-0000-0000-00000000000b", "role": "authenticated"}';
select lives_ok($$ select public.create_company('Padaria do Bruno', null, 'food', array['customers', 'products']) $$,
  'Bruno cria a empresa B só com Clientes e Produtos');
reset role;

-- A: cada um vê só o seu.
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is((select count(*)::int from public.companies), 1, 'Ana continua vendo só uma empresa');
select is((select count(*)::int from public.company_members), 1, 'Ana vê só os membros da empresa dela');
select is((select count(*)::int from public.company_modules), 5, 'Ana vê só os módulos da empresa dela');
select is(
  (select count(*)::int from public.companies where name = 'Padaria do Bruno'), 0,
  'Ana não vê a empresa B'
);

reset role;
-- id da empresa B (lido como superusuário)
create temp table ids_b as select id as b from public.companies where name = 'Padaria do Bruno';
grant select on ids_b to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-00000000000a", "role": "authenticated"}';
select is(
  public.linhas_afetadas('update public.companies set name = ''Invasão'' where id = (select b from ids_b)'), 0,
  'Ana não altera a empresa B'
);
select throws_ok(
  $$ insert into public.company_members (company_id, user_id, role)
     values ((select b from ids_b), 'aaaaaaaa-0000-0000-0000-00000000000a', 'owner') $$,
  '42501', null, 'Ana não se coloca como membro da empresa B'
);
select throws_ok(
  $$ insert into public.company_invites (company_id, email, role)
     values ((select b from ids_b), 'ana@teste.dev', 'owner') $$,
  '42501', null, 'Ana não cria convite na empresa B'
);
select throws_ok(
  $$ select public.set_company_module((select b from ids_b), 'sales', true) $$,
  '42501', null, 'Ana não mexe nos módulos da empresa B'
);
select throws_ok(
  $$ insert into public.company_modules (company_id, module_key) values ((select b from ids_b), 'sales') $$,
  '42501', null, 'cliente não faz INSERT direto em company_modules'
);
select is(public.is_member((select b from ids_b)), false, 'is_member é falso para outra empresa');
select is(public.module_enabled((select id from public.companies limit 1), 'sales'), true, 'módulo ativo na própria empresa');
select is(public.module_enabled((select b from ids_b), 'products'), false, 'module_enabled é falso fora da empresa');

-- Dependências de módulos (Ana é dona da A).
select throws_ok(
  $$ select public.set_company_module((select id from public.companies limit 1), 'products', false) $$,
  '23514', null, 'não desativa Produtos enquanto Vendas e Estoque dependem dele'
);
select lives_ok(
  $$ select public.set_company_module((select id from public.companies limit 1), 'dashboard', true) $$,
  'liga o Dashboard (Vendas está ativo)'
);
select throws_ok(
  $$ select public.set_company_module((select id from public.companies limit 1), 'sales', false) $$,
  '23514', null, 'não desativa Vendas enquanto Dashboard e Histórico dependem dele'
);
select lives_ok(
  $$ select public.set_company_module((select id from public.companies limit 1), 'dashboard', false) $$,
  'desativa o Dashboard'
);
select lives_ok(
  $$ select public.set_company_module((select id from public.companies limit 1), 'customer_history', false) $$,
  'desativa o Histórico'
);
select lives_ok(
  $$ select public.set_company_module((select id from public.companies limit 1), 'sales', false) $$,
  'agora desativa Vendas'
);
select is(public.module_enabled((select id from public.companies limit 1), 'sales'), false, 'módulo desativado deixa de valer');
select throws_ok(
  $$ select public.set_company_module((select id from public.companies limit 1), 'reports', true) $$,
  '23514', null, 'Relatórios exigem Vendas ativo'
);
select lives_ok(
  $$ select public.set_company_module((select id from public.companies limit 1), 'sales', true) $$,
  'religa Vendas'
);

-- Último dono não pode sair.
select throws_ok(
  $$ update public.company_members set role = 'staff' where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a empresa não fica sem dono (rebaixar)'
);
select throws_ok(
  $$ delete from public.company_members where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' $$,
  '23514', null, 'a empresa não fica sem dono (remover)'
);

-- Ana convida Sara.
select lives_ok(
  $$ insert into public.company_invites (company_id, email, role)
     values ((select id from public.companies limit 1), 'sara@teste.dev', 'staff') $$,
  'Ana convida Sara'
);
select throws_ok(
  $$ insert into public.company_invites (company_id, email, role)
     values ((select id from public.companies limit 1), 'Sara@Teste.dev ', 'staff') $$,
  '23514', null, 'e-mail do convite precisa estar normalizado'
);
select is((select count(*)::int from public.company_invites), 1, 'Ana vê o convite');
reset role;
create temp table inv_sara as select id from public.company_invites where email = 'sara@teste.dev';
grant select on inv_sara to authenticated;

-- Xuxa (sem empresa) não vê nada e não aceita convite alheio.
set local role authenticated;
set local request.jwt.claims = '{"sub": "dddddddd-0000-0000-0000-00000000000d", "role": "authenticated"}';
select is((select count(*)::int from public.companies), 0, 'quem não é membro não vê empresas');
select is((select count(*)::int from public.company_members), 0, 'quem não é membro não vê membros');
select is((select count(*)::int from public.company_modules), 0, 'quem não é membro não vê módulos');
select is((select count(*)::int from public.company_invites), 0, 'quem não é membro não vê convites');
select throws_ok(
  $$ select public.accept_invite((select id from inv_sara)) $$, '42501', null,
  'convite de outro e-mail não é aceito'
);
select is((select count(*)::int from public.my_pending_invites()), 0, 'Xuxa não tem convites pendentes');
reset role;

-- Paulo (e-mail não confirmado) não aceita convite mesmo com o e-mail certo.
insert into public.company_invites (company_id, email, role)
  values ((select id from public.companies where name = 'Loja da Ana'), 'paulo@teste.dev', 'staff');
create temp table inv_paulo as select id from public.company_invites where email = 'paulo@teste.dev';
grant select on inv_paulo to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub": "eeeeeeee-0000-0000-0000-00000000000e", "role": "authenticated"}';
select throws_ok(
  $$ select public.accept_invite((select id from inv_paulo)) $$, '42501', null,
  'e-mail não confirmado não aceita convite'
);
reset role;

-- Sara aceita e vira funcionária da A.
set local role authenticated;
set local request.jwt.claims = '{"sub": "cccccccc-0000-0000-0000-00000000000c", "role": "authenticated"}';
select is((select count(*)::int from public.my_pending_invites()), 1, 'Sara vê o convite pendente');
select lives_ok($$ select public.accept_invite((select id from inv_sara)) $$, 'Sara aceita o convite');
select throws_ok($$ select public.accept_invite((select id from inv_sara)) $$, '42501', null,
  'convite só vale uma vez');
select is((select count(*)::int from public.companies), 1, 'Sara vê a empresa A');
select is((select count(*)::int from public.company_modules), 4, 'Sara vê os módulos da A (4 ativos)');
select is(public.has_role((select id from public.companies limit 1), 'staff'), true, 'Sara é staff');
select is(public.has_role((select id from public.companies limit 1), 'owner'), false, 'Sara não é dona');
select is((select count(*)::int from public.company_invites), 0, 'funcionário não vê convites');
select is(
  public.linhas_afetadas('update public.companies set name = ''Golpe'''), 0,
  'funcionário não altera a empresa'
);
select throws_ok(
  $$ select public.set_company_module((select id from public.companies limit 1), 'funnel', true) $$,
  '42501', null, 'funcionário não liga módulos'
);
select throws_ok(
  $$ insert into public.company_invites (company_id, email, role)
     values ((select id from public.companies limit 1), 'novo@teste.dev', 'staff') $$,
  '42501', null, 'funcionário não convida ninguém'
);
select is(
  public.linhas_afetadas('update public.company_members set role = ''owner'' where user_id = ''cccccccc-0000-0000-0000-00000000000c'''), 0,
  'funcionário não se promove a dono'
);
select throws_ok(
  $$ update public.companies set created_by = 'cccccccc-0000-0000-0000-00000000000c' $$,
  '42501', null, 'colunas internas de companies não são graváveis pelo cliente'
);
reset role;

-- Trocar de empresa: Sara também cria a empresa dela e passa a ver as duas.
set local role authenticated;
set local request.jwt.claims = '{"sub": "cccccccc-0000-0000-0000-00000000000c", "role": "authenticated"}';
select lives_ok($$ select public.create_company('Ateliê da Sara') $$, 'Sara cria a própria empresa');
select is((select count(*)::int from public.companies), 2, 'Sara pertence a duas empresas e vê as duas');
reset role;

-- A empresa B continua intacta.
select is((select count(*)::int from public.company_members where company_id = (select b from ids_b)), 1, 'B continua só com o Bruno');
select is((select name from public.companies where id = (select b from ids_b)), 'Padaria do Bruno', 'B não foi alterada');

select * from finish();
rollback;
