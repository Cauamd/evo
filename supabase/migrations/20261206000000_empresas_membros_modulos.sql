-- Evo, Fase 0 (T4): empresas (tenants), membros, módulos ativos e convites.
--
-- Regras:
-- * O isolamento por empresa é a regra mais importante: RLS ligado em todas as tabelas.
-- * Quem não é membro não enxerga nada. Escritas sensíveis (criar empresa, ativar módulo,
--   aceitar convite) só passam pelas funções abaixo, nunca por INSERT direto do cliente.
-- * Desativar módulo só tira a linha de company_modules; os dados de negócio ficam.

-- ---------------------------------------------------------------------------
-- Utilidade
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 120),
  document text,                         -- CPF ou CNPJ, só números
  segment text check (segment in ('commerce', 'food', 'beauty', 'services', 'autonomous', 'resale')),
  logo_url text,
  phone text,
  email text,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);

comment on table public.companies is
  'Empresa cliente do Evo (tenant). Criada só por create_company(); o cliente nunca faz INSERT.';

create table public.company_members (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  unique (company_id, user_id)
);

create index company_members_company_idx on public.company_members (company_id);
create index company_members_user_idx on public.company_members (user_id) where active;

create table public.company_modules (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  module_key text not null check (module_key in (
    'customers', 'products', 'stock', 'sales', 'customer_history',
    'purchases', 'reports', 'dashboard', 'quotes', 'funnel'
  )),
  enabled_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  unique (company_id, module_key)
);

create index company_modules_company_idx on public.company_modules (company_id);

comment on table public.company_modules is
  'Uma linha por módulo ATIVO. Escrita só por set_company_module() e create_company().';

create table public.company_invites (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and position('@' in email) > 1),
  role text not null default 'staff' check (role in ('owner', 'staff')),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);

create index company_invites_company_idx on public.company_invites (company_id);
create index company_invites_email_idx on public.company_invites (email) where accepted_at is null;

create trigger companies_updated_at before update on public.companies
  for each row execute function public.set_updated_at();
create trigger company_members_updated_at before update on public.company_members
  for each row execute function public.set_updated_at();
create trigger company_modules_updated_at before update on public.company_modules
  for each row execute function public.set_updated_at();
create trigger company_invites_updated_at before update on public.company_invites
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Funções auxiliares das políticas (security definer: leem company_members sem recursão de RLS)
-- ---------------------------------------------------------------------------

create or replace function public.is_member(p_company uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.company_members m
    where m.company_id = p_company and m.user_id = auth.uid() and m.active
  );
$$;

-- Papel exato do usuário na empresa ('owner' ou 'staff').
create or replace function public.has_role(p_company uuid, p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.company_members m
    where m.company_id = p_company and m.user_id = auth.uid() and m.active and m.role = p_role
  );
$$;

create or replace function public.module_enabled(p_company uuid, p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.company_modules cm
    where cm.company_id = p_company and cm.module_key = p_key
  ) and public.is_member(p_company);
$$;

-- Dependências entre módulos: Vendas e Estoque exigem Produtos; Histórico exige Clientes e
-- Vendas; Resumo e Dashboard exigem Vendas. Compras, Orçamentos e Funil: ver ADR 0005.
create or replace function public.module_dependencies(p_key text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_key
    when 'stock' then array['products']
    when 'sales' then array['products']
    when 'customer_history' then array['customers', 'sales']
    when 'reports' then array['sales']
    when 'dashboard' then array['sales']
    when 'purchases' then array['products']
    when 'quotes' then array['customers', 'products']
    when 'funnel' then array['customers']
    else array[]::text[]
  end;
$$;

-- ---------------------------------------------------------------------------
-- Funções de negócio (RPC)
-- ---------------------------------------------------------------------------

-- Primeiro acesso: cria a empresa, torna quem chamou o dono e liga os módulos escolhidos.
-- Sem p_modules, liga os cinco do MVP.
create or replace function public.create_company(
  p_name text,
  p_document text default null,
  p_segment text default null,
  p_modules text[] default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_company uuid;
  v_mods text[];
  v_key text;
  v_dep text;
begin
  if v_uid is null then
    raise exception 'Entre na sua conta para criar a empresa.' using errcode = '28000';
  end if;

  v_mods := coalesce(p_modules, array['customers', 'products', 'stock', 'sales', 'customer_history']);

  foreach v_key in array v_mods loop
    if v_key not in ('customers', 'products', 'stock', 'sales', 'customer_history',
                     'purchases', 'reports', 'dashboard', 'quotes', 'funnel') then
      raise exception 'Módulo desconhecido: %', v_key using errcode = '22023';
    end if;
    foreach v_dep in array public.module_dependencies(v_key) loop
      if not (v_dep = any (v_mods)) then
        raise exception 'O módulo % precisa do módulo %.', v_key, v_dep using errcode = '22023';
      end if;
    end loop;
  end loop;

  insert into public.companies (name, document, segment, created_by)
  values (btrim(p_name), nullif(regexp_replace(coalesce(p_document, ''), '\D', '', 'g'), ''), p_segment, v_uid)
  returning id into v_company;

  insert into public.company_members (company_id, user_id, role, created_by)
  values (v_company, v_uid, 'owner', v_uid);

  insert into public.company_modules (company_id, module_key, created_by)
  select v_company, k, v_uid from unnest(v_mods) as k;

  return v_company;
end;
$$;

-- Liga ou desliga um módulo (só o dono). Respeita dependências nos dois sentidos.
create or replace function public.set_company_module(p_company uuid, p_key text, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dep text;
  v_dependent text;
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono da empresa pode ativar ou desativar módulos.' using errcode = '42501';
  end if;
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

-- Aceita um convite feito para o e-mail (confirmado) de quem chamou.
create or replace function public.accept_invite(p_invite uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_inv public.company_invites;
begin
  if v_uid is null then
    raise exception 'Entre na sua conta para aceitar o convite.' using errcode = '28000';
  end if;

  select lower(u.email) into v_email
  from auth.users u
  where u.id = v_uid and u.email_confirmed_at is not null;

  if v_email is null then
    raise exception 'Confirme seu e-mail antes de aceitar o convite.' using errcode = '42501';
  end if;

  select * into v_inv from public.company_invites
  where id = p_invite and email = v_email and accepted_at is null and expires_at > now()
  for update;

  if not found then
    raise exception 'Convite inválido, vencido ou de outro e-mail.' using errcode = '42501';
  end if;

  insert into public.company_members (company_id, user_id, role, created_by)
  values (v_inv.company_id, v_uid, v_inv.role, v_inv.created_by)
  on conflict (company_id, user_id) do update set active = true, role = excluded.role;

  update public.company_invites set accepted_at = now(), accepted_by = v_uid where id = v_inv.id;

  return v_inv.company_id;
end;
$$;

-- Convites pendentes para o e-mail de quem chamou (a tela de "você foi convidado").
create or replace function public.my_pending_invites()
returns table (id uuid, company_id uuid, company_name text, role text, expires_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.company_id, c.name, i.role, i.expires_at
  from public.company_invites i
  join public.companies c on c.id = i.company_id
  join auth.users u on u.id = auth.uid() and u.email_confirmed_at is not null
  where i.email = lower(u.email) and i.accepted_at is null and i.expires_at > now();
$$;

-- Nunca deixa a empresa sem dono ativo.
create or replace function public.guard_last_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.role = 'owner' and old.active
     and (tg_op = 'DELETE' or new.role <> 'owner' or not new.active)
     and not exists (
       select 1 from public.company_members m
       where m.company_id = old.company_id and m.id <> old.id and m.role = 'owner' and m.active
     )
     -- apagar a empresa inteira (cascade) continua permitido
     and exists (select 1 from public.companies c where c.id = old.company_id) then
    raise exception 'A empresa precisa ter pelo menos um dono ativo.' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger company_members_guard_last_owner
  before update or delete on public.company_members
  for each row execute function public.guard_last_owner();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.company_modules enable row level security;
alter table public.company_invites enable row level security;

create policy "companies: membros leem" on public.companies
  for select to authenticated using (public.is_member(id));
create policy "companies: dono altera" on public.companies
  for update to authenticated using (public.has_role(id, 'owner')) with check (public.has_role(id, 'owner'));

create policy "company_members: membros leem" on public.company_members
  for select to authenticated using (public.is_member(company_id));
create policy "company_members: dono altera" on public.company_members
  for update to authenticated using (public.has_role(company_id, 'owner')) with check (public.has_role(company_id, 'owner'));
create policy "company_members: dono remove" on public.company_members
  for delete to authenticated using (public.has_role(company_id, 'owner'));

create policy "company_modules: membros leem" on public.company_modules
  for select to authenticated using (public.is_member(company_id));

create policy "company_invites: dono lê" on public.company_invites
  for select to authenticated using (public.has_role(company_id, 'owner'));
create policy "company_invites: dono convida" on public.company_invites
  for insert to authenticated with check (public.has_role(company_id, 'owner'));
create policy "company_invites: dono cancela" on public.company_invites
  for delete to authenticated using (public.has_role(company_id, 'owner') and accepted_at is null);

-- ---------------------------------------------------------------------------
-- Permissões (defesa em profundidade: o que RLS não cobre, o GRANT cobre)
-- ---------------------------------------------------------------------------

revoke all on public.companies, public.company_members, public.company_modules, public.company_invites
  from public, anon, authenticated;

grant select on public.companies, public.company_members, public.company_modules to authenticated;
grant update (name, document, segment, logo_url, phone, email, settings) on public.companies to authenticated;
grant update (role, active) on public.company_members to authenticated;
grant delete on public.company_members to authenticated;
grant select, delete on public.company_invites to authenticated;
grant insert (company_id, email, role) on public.company_invites to authenticated;

revoke all on function
  public.is_member(uuid), public.has_role(uuid, text), public.module_enabled(uuid, text),
  public.module_dependencies(text), public.create_company(text, text, text, text[]),
  public.set_company_module(uuid, text, boolean), public.accept_invite(uuid),
  public.my_pending_invites(), public.guard_last_owner()
  from public, anon;

grant execute on function
  public.is_member(uuid), public.has_role(uuid, text), public.module_enabled(uuid, text),
  public.module_dependencies(text), public.create_company(text, text, text, text[]),
  public.set_company_module(uuid, text, boolean), public.accept_invite(uuid),
  public.my_pending_invites()
  to authenticated;
