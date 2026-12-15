-- F4 T2 (ADR 0030): acesso por funcionário. Perfil pronto (Gerente, Vendedor, Caixa, Estoquista, Personalizado),
-- permissões por tela (ver, criar, editar, excluir) e especiais (ver custo e lucro, dar desconto e mudar preço,
-- fechar caixa, ver relatórios), por pessoa. Bloquear corta o acesso sem apagar nada.
--
-- As permissões antigas da empresa (settings.permissions) viram ações de tela, igual a packages/core/src/access.ts:
--   edit_products = products/edit · adjust_stock = stock/edit · cancel_sales = sales/delete.
-- set_company_settings continua aceitando "permissions" (o app já instalado usa): aplica a todos os funcionários.
-- A conferência por tela nas políticas de cada tabela vem na T2b (can_screen já fica pronta aqui).

-- ---------------------------------------------------------------------------
-- Colunas
-- ---------------------------------------------------------------------------

alter table public.company_members
  add column profile text not null default 'seller'
    check (profile in ('manager', 'seller', 'cashier', 'stock', 'custom')),
  -- Padrão = perfil Vendedor (presetFor('seller') no core).
  add column permissions jsonb not null default '{
    "screens": {"dashboard": ["view"], "funnel": ["view", "create", "edit"], "sales": ["view", "create", "edit"],
                "quotes": ["view", "create", "edit"], "customers": ["view", "create", "edit"],
                "products": ["view"], "stock": ["view"]},
    "special": {"see_costs": false, "discount_prices": false, "close_cash": false, "see_reports": false}
  }'::jsonb
    check (jsonb_typeof(permissions) = 'object'),
  add column blocked_at timestamptz,
  add constraint company_members_blocked_staff check (blocked_at is null or role = 'staff');

comment on column public.company_members.permissions is
  'Acesso do funcionário: {"screens": {tela: [view|create|edit|delete]}, "special": {see_costs|discount_prices|close_cash|see_reports: bool}}. Dono ignora.';

-- Perfil, permissões e bloqueio só mudam pelas funções abaixo (validação, plano e auditoria).
revoke update on public.company_members from authenticated;
grant update (role, active, updated_at) on public.company_members to authenticated;

-- Funcionários atuais: ficam como estavam (tudo que já viam), com as permissões que a empresa tinha.
update public.company_members m
set profile = 'custom',
    permissions = jsonb_build_object(
      'screens', jsonb_build_object(
        'dashboard', '["view", "create", "edit", "delete"]'::jsonb,
        'funnel', '["view", "create", "edit", "delete"]'::jsonb,
        'sales', case when c.settings -> 'permissions' ->> 'cancel_sales' = 'true'
                      then '["view", "create", "edit", "delete"]'::jsonb else '["view", "create", "edit"]'::jsonb end,
        'quotes', '["view", "create", "edit", "delete"]'::jsonb,
        'cash', '["view", "create", "edit", "delete"]'::jsonb,
        'customers', '["view", "create", "edit", "delete"]'::jsonb,
        'products', case when c.settings -> 'permissions' ->> 'edit_products' = 'true'
                         then '["view", "create", "edit", "delete"]'::jsonb else '["view"]'::jsonb end,
        'stock', case when c.settings -> 'permissions' ->> 'adjust_stock' = 'true'
                      then '["view", "create", "edit", "delete"]'::jsonb else '["view"]'::jsonb end,
        'purchases', '["view", "create", "edit", "delete"]'::jsonb),
      'special', jsonb_build_object(
        'see_costs', c.settings -> 'permissions' ->> 'see_costs' = 'true',
        'discount_prices', c.settings -> 'permissions' ->> 'discount_prices' = 'true',
        'close_cash', true,
        'see_reports', true))
from public.companies c
where c.id = m.company_id and m.role = 'staff';

-- ---------------------------------------------------------------------------
-- Membro bloqueado não é membro (perde o acesso a tudo pela RLS)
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
    where m.company_id = p_company and m.user_id = auth.uid() and m.active and m.blocked_at is null
  );
$$;

create or replace function public.has_role(p_company uuid, p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.company_members m
    where m.company_id = p_company and m.user_id = auth.uid() and m.active and m.blocked_at is null and m.role = p_role
  );
$$;

-- ---------------------------------------------------------------------------
-- Permissões: especiais e antigas (can) e por tela (can_screen)
-- ---------------------------------------------------------------------------

create or replace function public.can(p_company uuid, p_perm text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role(p_company, 'owner')
    or exists (
      select 1 from public.company_members m
      where m.company_id = p_company and m.user_id = auth.uid() and m.active and m.blocked_at is null and m.role = 'staff'
        and case p_perm
          when 'edit_products' then coalesce(m.permissions -> 'screens' -> 'products', '[]'::jsonb) ? 'edit'
          when 'adjust_stock' then coalesce(m.permissions -> 'screens' -> 'stock', '[]'::jsonb) ? 'edit'
          when 'cancel_sales' then coalesce(m.permissions -> 'screens' -> 'sales', '[]'::jsonb) ? 'delete'
          when 'see_costs' then coalesce(m.permissions -> 'special' ->> 'see_costs', 'false') = 'true'
          when 'discount_prices' then coalesce(m.permissions -> 'special' ->> 'discount_prices', 'false') = 'true'
          when 'close_cash' then coalesce(m.permissions -> 'special' ->> 'close_cash', 'false') = 'true'
          when 'see_reports' then coalesce(m.permissions -> 'special' ->> 'see_reports', 'false') = 'true'
          else false
        end
    );
$$;

create or replace function public.can_screen(p_company uuid, p_screen text, p_action text default 'view')
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role(p_company, 'owner')
    or exists (
      select 1 from public.company_members m
      where m.company_id = p_company and m.user_id = auth.uid() and m.active and m.blocked_at is null and m.role = 'staff'
        and coalesce(m.permissions -> 'screens' -> p_screen, '[]'::jsonb) ? p_action
    );
$$;

revoke all on function public.can_screen(uuid, text, text) from public, anon;
grant execute on function public.can_screen(uuid, text, text) to authenticated;

-- Valida o JSON de permissões vindo da tela (telas e ações conhecidas, especiais sim ou não).
create or replace function public.validate_member_permissions(p_perms jsonb)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_key text;
  v_val jsonb;
begin
  if p_perms is null or jsonb_typeof(p_perms) <> 'object'
     or jsonb_typeof(coalesce(p_perms -> 'screens', '{}'::jsonb)) <> 'object'
     or jsonb_typeof(coalesce(p_perms -> 'special', '{}'::jsonb)) <> 'object' then
    raise exception 'Permissões em formato inválido.' using errcode = '22023';
  end if;
  for v_key, v_val in select * from jsonb_each(coalesce(p_perms -> 'screens', '{}'::jsonb)) loop
    if v_key not in ('dashboard', 'funnel', 'sales', 'quotes', 'cash', 'customers', 'products', 'stock', 'purchases') then
      raise exception 'Tela desconhecida: %', v_key using errcode = '22023';
    end if;
    if jsonb_typeof(v_val) <> 'array' or exists (
      select 1 from jsonb_array_elements(v_val) a
      where jsonb_typeof(a) <> 'string' or a #>> '{}' not in ('view', 'create', 'edit', 'delete')
    ) then
      raise exception 'Ação desconhecida na tela %.', v_key using errcode = '22023';
    end if;
  end loop;
  for v_key, v_val in select * from jsonb_each(coalesce(p_perms -> 'special', '{}'::jsonb)) loop
    if v_key not in ('see_costs', 'discount_prices', 'close_cash', 'see_reports') then
      raise exception 'Permissão desconhecida: %', v_key using errcode = '22023';
    end if;
    if jsonb_typeof(v_val) <> 'boolean' then
      raise exception 'Permissão % precisa ser sim ou não.', v_key using errcode = '22023';
    end if;
  end loop;
end;
$$;

revoke all on function public.validate_member_permissions(jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RPCs do dono: mudar o acesso e bloquear
-- ---------------------------------------------------------------------------

create or replace function public.set_member_access(p_company uuid, p_user uuid, p_profile text, p_permissions jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono muda o acesso da equipe.' using errcode = '42501';
  end if;
  if not public.plan_allows(p_company, 'perfis-acesso') then
    raise exception 'Perfis de acesso fazem parte do plano Completo.' using errcode = '53400', hint = 'perfis-acesso';
  end if;
  if p_profile not in ('manager', 'seller', 'cashier', 'stock', 'custom') then
    raise exception 'Escolha um perfil de acesso.' using errcode = '22023';
  end if;
  perform public.validate_member_permissions(p_permissions);
  update public.company_members
    set profile = p_profile,
        permissions = jsonb_build_object('screens', coalesce(p_permissions -> 'screens', '{}'::jsonb),
                                         'special', coalesce(p_permissions -> 'special', '{}'::jsonb)),
        updated_at = now()
  where company_id = p_company and user_id = p_user and role = 'staff';
  if not found then
    raise exception 'Funcionário não encontrado nesta empresa.' using errcode = 'P0002';
  end if;
  perform public.audit_write(p_company, 'member.access', jsonb_build_object('user_id', p_user, 'profile', p_profile));
end;
$$;

revoke all on function public.set_member_access(uuid, uuid, text, jsonb) from public, anon;
grant execute on function public.set_member_access(uuid, uuid, text, jsonb) to authenticated;

create or replace function public.set_member_blocked(p_company uuid, p_user uuid, p_blocked boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono bloqueia ou libera o acesso.' using errcode = '42501';
  end if;
  update public.company_members
    set blocked_at = case when p_blocked then coalesce(blocked_at, now()) end,
        updated_at = now()
  where company_id = p_company and user_id = p_user and role = 'staff';
  if not found then
    raise exception 'Funcionário não encontrado nesta empresa.' using errcode = 'P0002';
  end if;
  perform public.audit_write(p_company, case when p_blocked then 'member.block' else 'member.unblock' end,
                             jsonb_build_object('user_id', p_user));
end;
$$;

revoke all on function public.set_member_blocked(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_member_blocked(uuid, uuid, boolean) to authenticated;

-- Acesso de quem está usando (o app e a web montam menu e botões com isto).
create or replace function public.my_access(p_company uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('role', m.role, 'profile', m.profile, 'permissions', m.permissions)
  from public.company_members m
  where m.company_id = p_company and m.user_id = auth.uid() and m.active and m.blocked_at is null;
$$;

revoke all on function public.my_access(uuid) from public, anon;
grant execute on function public.my_access(uuid) to authenticated;

-- Equipe (só o dono recebe dados): agora com perfil, permissões e bloqueio.
drop function public.company_team(uuid);
create function public.company_team(p_company uuid)
returns table (user_id uuid, email text, name text, role text, active boolean, profile text, permissions jsonb, blocked_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id,
         u.email::text,
         coalesce(u.raw_user_meta_data ->> 'name', ''),
         m.role,
         m.active,
         m.profile,
         m.permissions,
         m.blocked_at
  from public.company_members m
  join auth.users u on u.id = m.user_id
  where m.company_id = p_company
    and public.has_role(p_company, 'owner')
  order by (m.role = 'owner') desc, m.created_at;
$$;

revoke all on function public.company_team(uuid) from public, anon;
grant execute on function public.company_team(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Ponte para o app já instalado: "permissions" da empresa aplica a todos os funcionários
-- ---------------------------------------------------------------------------

create or replace function public.apply_legacy_permission(p_company uuid, p_perm text, p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tela text;
  v_acoes jsonb;
begin
  if p_perm in ('see_costs', 'discount_prices') then
    update public.company_members
      set permissions = jsonb_set(permissions, array['special', p_perm], to_jsonb(p_on), true), profile = 'custom'
    where company_id = p_company and role = 'staff';
    return;
  end if;
  v_tela := case p_perm when 'edit_products' then 'products' when 'adjust_stock' then 'stock' when 'cancel_sales' then 'sales' end;
  v_acoes := case
    when p_perm = 'cancel_sales' and p_on then '["view", "create", "edit", "delete"]'::jsonb
    when p_perm = 'cancel_sales' then '["view", "create", "edit"]'::jsonb
    when p_on then '["view", "create", "edit", "delete"]'::jsonb
    else '["view"]'::jsonb end;
  update public.company_members
    set permissions = jsonb_set(permissions, array['screens', v_tela], v_acoes, true), profile = 'custom'
  where company_id = p_company and role = 'staff';
end;
$$;

revoke all on function public.apply_legacy_permission(uuid, text, boolean) from public, anon, authenticated;

create or replace function public.set_company_settings(p_company uuid, p_settings jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_perm text;
  v_novo jsonb;
begin
  if not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono da empresa pode mudar as configurações.' using errcode = '42501';
  end if;
  if p_settings ? 'stock_policy' and p_settings ->> 'stock_policy' not in ('warn', 'block') then
    raise exception 'Escolha avisar ou bloquear a venda sem saldo.' using errcode = '22023';
  end if;
  if p_settings ? 'permissions' then
    for v_perm in select jsonb_object_keys(p_settings -> 'permissions') loop
      if v_perm not in ('cancel_sales', 'adjust_stock', 'edit_products', 'see_costs', 'discount_prices') then
        raise exception 'Permissão desconhecida: %', v_perm using errcode = '22023';
      end if;
      if jsonb_typeof(p_settings -> 'permissions' -> v_perm) <> 'boolean' then
        raise exception 'Permissão % precisa ser sim ou não.', v_perm using errcode = '22023';
      end if;
    end loop;
    -- App antigo: liga ou desliga para todos os funcionários (as permissões agora são por pessoa).
    for v_perm in select jsonb_object_keys(p_settings -> 'permissions') loop
      perform public.apply_legacy_permission(p_company, v_perm, (p_settings -> 'permissions' ->> v_perm)::boolean);
    end loop;
  end if;

  update public.companies c
  set settings = c.settings
    || jsonb_strip_nulls(jsonb_build_object('stock_policy', p_settings -> 'stock_policy'))
    || case when p_settings ? 'permissions'
         then jsonb_build_object('permissions', coalesce(c.settings -> 'permissions', '{}'::jsonb) || (p_settings -> 'permissions'))
         else '{}'::jsonb end
  where c.id = p_company
  returning settings into v_novo;
  return v_novo;
end;
$$;

-- ---------------------------------------------------------------------------
-- Fechar caixa exige a permissão "Fechar caixa" (o dono sempre pode)
-- ---------------------------------------------------------------------------

create or replace function public.close_cash_session(p_company uuid, p_counted_cents bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s public.cash_sessions;
  v_esperado bigint;
  v_contado bigint;
begin
  perform public.cash_guard(p_company);
  if not public.can(p_company, 'close_cash') then
    raise exception 'Você não tem permissão para fechar o caixa. Peça ao dono.' using errcode = '42501';
  end if;
  select * into v_s from public.cash_sessions where company_id = p_company and closed_at is null for update;
  if not found then
    raise exception 'Não há caixa aberto.' using errcode = '22023';
  end if;
  if p_counted_cents is not null and p_counted_cents < 0 then
    raise exception 'A contagem não pode ser negativa.' using errcode = '22023';
  end if;
  v_esperado := public.cash_expected(v_s.id);
  v_contado := case when public.module_level(p_company, 'cash') = 'avancado' then p_counted_cents end;
  update public.cash_sessions
    set closed_at = now(), closed_by = auth.uid(), expected_cents = v_esperado, counted_cents = v_contado
  where id = v_s.id;
  return jsonb_build_object('id', v_s.id, 'expected_cents', v_esperado, 'counted_cents', v_contado,
                            'difference_cents', case when v_contado is not null then v_contado - v_esperado end);
end;
$$;
