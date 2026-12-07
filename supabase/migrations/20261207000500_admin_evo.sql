-- Fase 1, T7: painel interno do Evo (/admin). ADR 0010.
-- Admin Evo = usuário com app_metadata.role = 'evo_admin' (só o service_role grava app_metadata)
-- e sessão com segundo fator (aal2, TOTP). As funções admin_* checam isso e registram cada
-- acesso em admin_access_logs. O painel não usa service_role: tudo passa por estas funções.

-- ---------------------------------------------------------------------------
-- Quem é admin
-- ---------------------------------------------------------------------------

create or replace function public.is_evo_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'evo_admin'
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

create or replace function public.require_evo_admin()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_evo_admin() then
    raise exception 'Acesso restrito à equipe do Evo.' using errcode = '42501';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Registro de acesso
-- ---------------------------------------------------------------------------

create table public.admin_access_logs (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users (id) on delete set null,
  company_id uuid references public.companies (id) on delete set null,
  action text not null check (action in ('list_companies', 'view_company', 'set_module')),
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

comment on table public.admin_access_logs is
  'Cada acesso da equipe do Evo aos dados de uma empresa. Só as funções admin_* gravam e leem.';

create index admin_access_logs_company_idx on public.admin_access_logs (company_id);
create index admin_access_logs_created_idx on public.admin_access_logs (created_at desc);

alter table public.admin_access_logs enable row level security;
-- Sem políticas: ninguém lê nem grava direto pela API.
revoke all on public.admin_access_logs from anon, authenticated;

create or replace function public.log_admin_access(p_company uuid, p_action text, p_detail jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.admin_access_logs (admin_id, company_id, action, detail)
  values (auth.uid(), p_company, p_action, coalesce(p_detail, '{}'::jsonb));
$$;

-- ---------------------------------------------------------------------------
-- Módulos: regra única para o dono e para o admin
-- ---------------------------------------------------------------------------

create or replace function public.apply_company_module(p_company uuid, p_key text, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dep text;
  v_dependent text;
begin
  if p_key not in ('customers', 'products', 'stock', 'sales', 'customer_history',
                   'purchases', 'reports', 'dashboard', 'quotes', 'funnel') then
    raise exception 'Módulo desconhecido: %', p_key using errcode = '22023';
  end if;

  if p_enabled then
    foreach v_dep in array public.module_dependencies(p_key) loop
      if not exists (select 1 from public.company_modules
                     where company_id = p_company and module_key = v_dep) then
        raise exception 'Ative antes o módulo %: o módulo % depende dele.', v_dep, p_key using errcode = '23514';
      end if;
    end loop;
    insert into public.company_modules (company_id, module_key, created_by)
    values (p_company, p_key, auth.uid())
    on conflict (company_id, module_key) do nothing;
  else
    select cm.module_key into v_dependent
    from public.company_modules cm
    where cm.company_id = p_company and p_key = any (public.module_dependencies(cm.module_key))
    limit 1;
    if v_dependent is not null then
      raise exception 'Desative antes o módulo %: ele depende de %.', v_dependent, p_key using errcode = '23514';
    end if;
    delete from public.company_modules where company_id = p_company and module_key = p_key;
  end if;
end;
$$;

create or replace function public.set_company_module(p_company uuid, p_key text, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono da empresa pode ativar ou desativar módulos.' using errcode = '42501';
  end if;
  perform public.apply_company_module(p_company, p_key, p_enabled);
end;
$$;

-- ---------------------------------------------------------------------------
-- Funções do painel
-- ---------------------------------------------------------------------------

-- Lista de contas com números de uso. Busca por nome da empresa, documento ou e-mail do dono.
create or replace function public.admin_list_companies(p_search text default null)
returns table (
  id uuid,
  name text,
  document text,
  segment text,
  created_at timestamptz,
  owner_email text,
  members int,
  modules text[],
  products int,
  customers int,
  sales int,
  last_sale_at timestamptz,
  onboarded boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_busca text := nullif(btrim(coalesce(p_search, '')), '');
begin
  perform public.require_evo_admin();
  perform public.log_admin_access(null, 'list_companies', jsonb_strip_nulls(jsonb_build_object('search', v_busca)));
  return query
  select c.id, c.name, c.document, c.segment, c.created_at,
         (select u.email::text from public.company_members m join auth.users u on u.id = m.user_id
          where m.company_id = c.id and m.role = 'owner' and m.active order by m.created_at limit 1),
         (select count(*)::int from public.company_members m where m.company_id = c.id and m.active),
         coalesce((select array_agg(cm.module_key order by cm.module_key) from public.company_modules cm where cm.company_id = c.id), '{}'),
         (select count(*)::int from public.products p where p.company_id = c.id),
         (select count(*)::int from public.customers cu where cu.company_id = c.id),
         (select count(*)::int from public.sales s where s.company_id = c.id and s.status <> 'canceled'),
         (select max(s.sold_at) from public.sales s where s.company_id = c.id),
         c.settings ? 'onboarded_at'
  from public.companies c
  where v_busca is null
     or c.name ilike '%' || v_busca || '%'
     or c.document = regexp_replace(v_busca, '\D', '', 'g')
     or exists (select 1 from public.company_members m join auth.users u on u.id = m.user_id
                where m.company_id = c.id and u.email ilike '%' || v_busca || '%')
  order by c.created_at desc
  limit 200;
end;
$$;

-- Ficha de uma conta para suporte: dados, membros, módulos e números (sem custo nem dados de clientes).
create or replace function public.admin_company_detail(p_company uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  perform public.require_evo_admin();
  if not exists (select 1 from public.companies where id = p_company) then
    raise exception 'Empresa não encontrada.' using errcode = 'P0002';
  end if;
  perform public.log_admin_access(p_company, 'view_company');

  select jsonb_build_object(
    'id', c.id, 'name', c.name, 'document', c.document, 'segment', c.segment,
    'phone', c.phone, 'email', c.email, 'logo_url', c.logo_url, 'created_at', c.created_at,
    'onboarded_at', c.settings ->> 'onboarded_at',
    'stock_policy', coalesce(c.settings ->> 'stock_policy', 'warn'),
    'modules', coalesce((select jsonb_agg(cm.module_key order by cm.module_key) from public.company_modules cm where cm.company_id = c.id), '[]'::jsonb),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('email', u.email, 'name', u.raw_user_meta_data ->> 'name',
                                          'role', m.role, 'active', m.active, 'since', m.created_at,
                                          'last_sign_in_at', u.last_sign_in_at)
                       order by m.role, m.created_at)
      from public.company_members m join auth.users u on u.id = m.user_id
      where m.company_id = c.id), '[]'::jsonb),
    'pending_invites', (select count(*) from public.company_invites i
                        where i.company_id = c.id and i.accepted_at is null and i.expires_at > now()),
    'counts', jsonb_build_object(
      'products', (select count(*) from public.products p where p.company_id = c.id),
      'customers', (select count(*) from public.customers cu where cu.company_id = c.id),
      'sales', (select count(*) from public.sales s where s.company_id = c.id and s.status <> 'canceled'),
      'sales_30d', (select count(*) from public.sales s where s.company_id = c.id and s.status <> 'canceled'
                    and s.sold_at >= now() - interval '30 days'),
      'revenue_30d_cents', (select coalesce(sum(s.total_cents), 0) from public.sales s where s.company_id = c.id
                            and s.status <> 'canceled' and s.sold_at >= now() - interval '30 days'),
      'last_sale_at', (select max(s.sold_at) from public.sales s where s.company_id = c.id)
    )
  ) into v
  from public.companies c where c.id = p_company;
  return v;
end;
$$;

-- Admin liga ou desliga módulo de uma conta (mesmas dependências do dono).
create or replace function public.admin_set_module(p_company uuid, p_key text, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_evo_admin();
  if not exists (select 1 from public.companies where id = p_company) then
    raise exception 'Empresa não encontrada.' using errcode = 'P0002';
  end if;
  perform public.apply_company_module(p_company, p_key, p_enabled);
  perform public.log_admin_access(p_company, 'set_module', jsonb_build_object('module', p_key, 'enabled', p_enabled));
end;
$$;

-- Registro de acessos (mais recentes primeiro). Ver o registro não gera registro.
create or replace function public.admin_access_log(p_company uuid default null, p_limit int default 100)
returns table (
  id bigint,
  created_at timestamptz,
  admin_email text,
  company_id uuid,
  company_name text,
  action text,
  detail jsonb
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_evo_admin();
  return query
  select l.id, l.created_at, u.email::text, l.company_id, c.name, l.action, l.detail
  from public.admin_access_logs l
  left join auth.users u on u.id = l.admin_id
  left join public.companies c on c.id = l.company_id
  where p_company is null or l.company_id = p_company
  order by l.created_at desc, l.id desc
  limit least(greatest(coalesce(p_limit, 100), 1), 500);
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------------

revoke all on function public.is_evo_admin() from public, anon;
revoke all on function public.require_evo_admin() from public, anon, authenticated;
revoke all on function public.log_admin_access(uuid, text, jsonb) from public, anon, authenticated;
revoke all on function public.apply_company_module(uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.admin_list_companies(text) from public, anon;
revoke all on function public.admin_company_detail(uuid) from public, anon;
revoke all on function public.admin_set_module(uuid, text, boolean) from public, anon;
revoke all on function public.admin_access_log(uuid, int) from public, anon;

grant execute on function public.is_evo_admin() to authenticated;
grant execute on function public.admin_list_companies(text) to authenticated;
grant execute on function public.admin_company_detail(uuid) to authenticated;
grant execute on function public.admin_set_module(uuid, text, boolean) to authenticated;
grant execute on function public.admin_access_log(uuid, int) to authenticated;
