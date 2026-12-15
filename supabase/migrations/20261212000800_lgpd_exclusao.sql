-- T9 (correções da vistoria): LGPD, exclusão da empresa (prazo de 30 dias) e da conta.
--
-- * Dono pede a exclusão da empresa digitando EXCLUIR. Fica 30 dias "agendada": a empresa só lê e exporta
--   (can_write falso) e o dono pode desfazer. Passado o prazo, uma rotina diária (pg_cron) apaga tudo.
-- * Excluir a conta (login) só é possível sem empresa ativa em que a pessoa seja dona. Quem é funcionário
--   sai das empresas e a conta é apagada.
-- * Nada de service_role: tudo é função SQL com checagem de perfil, sem Edge Function.

alter table public.companies
  add column deletion_requested_at timestamptz,
  add column deletion_scheduled_for timestamptz,
  add constraint companies_deletion_pair check ((deletion_requested_at is null) = (deletion_scheduled_for is null));

-- Só as funções abaixo mexem nessas colunas (o UPDATE do cliente já é por coluna).
create index companies_deletion_due_idx on public.companies (deletion_scheduled_for) where deletion_scheduled_for is not null;

create or replace function public.deletion_scheduled(p_company uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.companies c where c.id = p_company and c.deletion_scheduled_for is not null);
$$;
revoke all on function public.deletion_scheduled(uuid) from public, anon;
grant execute on function public.deletion_scheduled(uuid) to authenticated;

-- Empresa agendada para exclusão só lê e exporta.
create or replace function public.can_write(p_company uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_member(p_company) and not public.deletion_scheduled(p_company);
$$;

-- Dono pede a exclusão. Idempotente: pedir de novo devolve a data já marcada.
create or replace function public.request_company_deletion(p_company uuid, p_confirm text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quando timestamptz;
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono da empresa pode pedir a exclusão.' using errcode = '42501';
  end if;
  if btrim(coalesce(p_confirm, '')) <> 'EXCLUIR' then
    raise exception 'Digite EXCLUIR para confirmar.' using errcode = '22023';
  end if;
  select deletion_scheduled_for into v_quando from public.companies where id = p_company;
  if v_quando is not null then
    return v_quando;
  end if;
  update public.companies
    set deletion_requested_at = now(), deletion_scheduled_for = now() + interval '30 days'
    where id = p_company
    returning deletion_scheduled_for into v_quando;
  perform public.audit_write(p_company, 'company.deletion_requested', jsonb_build_object('scheduled_for', v_quando));
  return v_quando;
end;
$$;

-- Dono desfaz o pedido dentro do prazo.
create or replace function public.cancel_company_deletion(p_company uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono da empresa pode cancelar a exclusão.' using errcode = '42501';
  end if;
  update public.companies set deletion_requested_at = null, deletion_scheduled_for = null
    where id = p_company and deletion_scheduled_for is not null;
  if found then
    perform public.audit_write(p_company, 'company.deletion_canceled', '{}'::jsonb);
  end if;
end;
$$;
revoke all on function public.request_company_deletion(uuid, text), public.cancel_company_deletion(uuid) from public, anon;
grant execute on function public.request_company_deletion(uuid, text), public.cancel_company_deletion(uuid) to authenticated;

-- Excluir a própria conta (login). Quem é dono de empresa ainda ativa precisa excluí-la antes (ou ter pedido a
-- exclusão: aí a empresa segue o prazo de 30 dias e a conta pode ir embora).
create or replace function public.delete_my_account(p_confirm text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_nome text;
begin
  if v_user is null then
    raise exception 'Entre na sua conta para excluí-la.' using errcode = '42501';
  end if;
  if btrim(coalesce(p_confirm, '')) <> 'EXCLUIR MINHA CONTA' then
    raise exception 'Digite EXCLUIR MINHA CONTA para confirmar.' using errcode = '22023';
  end if;
  select c.name into v_nome
  from public.company_members m join public.companies c on c.id = m.company_id
  where m.user_id = v_user and m.role = 'owner' and m.active and c.deletion_scheduled_for is null
  order by c.created_at limit 1;
  if v_nome is not null then
    raise exception 'Você é dono da empresa "%". Peça a exclusão dela antes de excluir sua conta.', v_nome using errcode = '55000';
  end if;

  -- Sai das empresas primeiro: o registro de alterações ainda enxerga a pessoa e guarda só o identificador.
  delete from public.company_members where user_id = v_user;
  delete from auth.users where id = v_user;
end;
$$;
revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;

-- O último dono pode sair (ou a conta dele ser apagada) quando a empresa já está agendada para exclusão.
do $$
declare
  v_def text;
  v_ancora constant text := 'and exists (select 1 from public.companies c where c.id = old.company_id) then';
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'guard_last_owner';
  if v_def is null or (length(v_def) - length(replace(v_def, v_ancora, ''))) / length(v_ancora) <> 1 then
    raise exception 'Trecho de guard_last_owner não encontrado (ou repetido).';
  end if;
  execute replace(v_def, v_ancora,
    'and exists (select 1 from public.companies c where c.id = old.company_id and c.deletion_scheduled_for is null) then');
end $$;

-- Movimento de estoque continua intocável, exceto quando a rotina de exclusão apaga a empresa inteira.
create or replace function public.forbid_movement_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and (
       not exists (select 1 from public.companies c where c.id = old.company_id)
       or coalesce(current_setting('evo.purge_company', true), '') = old.company_id::text) then
    return old;
  end if;
  raise exception 'Movimento de estoque não pode ser alterado nem apagado. Faça um ajuste.' using errcode = '42501';
end;
$$;

-- Apaga as empresas cujo prazo venceu. Só a rotina (pg_cron) e o dono do banco chamam.
-- A ordem importa: várias tabelas apontam para produtos, clientes, fornecedores e funcionários com "restrict".
create or replace function public.purge_scheduled_companies()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_n int := 0;
begin
  for v_id in
    select id from public.companies where deletion_scheduled_for is not null and deletion_scheduled_for <= now()
  loop
    perform set_config('evo.purge_company', v_id::text, true);
    delete from public.company_members where company_id = v_id;
    delete from public.payroll_advances where company_id = v_id;
    delete from public.payroll_payments where company_id = v_id;
    delete from public.quote_items where company_id = v_id;
    delete from public.sale_items where company_id = v_id;
    delete from public.purchase_items where company_id = v_id;
    delete from public.recipe_items where company_id = v_id;
    delete from public.stock_movements where company_id = v_id;
    delete from public.sales where company_id = v_id;
    delete from public.purchases where company_id = v_id;
    delete from public.products where company_id = v_id and parent_id is not null;
    delete from public.companies where id = v_id;
    v_n := v_n + 1;
  end loop;
  perform set_config('evo.purge_company', '', true);
  return v_n;
end;
$$;
revoke all on function public.purge_scheduled_companies() from public, anon, authenticated;

-- Painel do Evo: empresas com exclusão agendada (sem dados de clientes).
create or replace function public.admin_pending_deletions()
returns table (company_id uuid, requested_at timestamptz, scheduled_for timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_evo_admin();
  return query
    select c.id, c.deletion_requested_at, c.deletion_scheduled_for
    from public.companies c where c.deletion_scheduled_for is not null
    order by c.deletion_scheduled_for;
end;
$$;
revoke all on function public.admin_pending_deletions() from public, anon;
grant execute on function public.admin_pending_deletions() to authenticated;

-- Rotina diária, 06:00 UTC (03:00 em São Paulo). Se a extensão não existir no ambiente, a migration segue
-- e a rotina precisa ser agendada à mão (ver docs/decisoes/0025).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('evo-purge-companies', '0 6 * * *', 'select public.purge_scheduled_companies()');
  else
    raise notice 'pg_cron indisponível: agende public.purge_scheduled_companies() por fora.';
  end if;
end $$;
