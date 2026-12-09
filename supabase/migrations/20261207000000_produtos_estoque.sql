-- Evo, Fase 1 (T1 e T2): permissões configuráveis, categorias, produtos, insumos, serviços e estoque.
--
-- Regras:
-- * Isolamento por empresa em tudo (RLS com is_member e módulo ativo).
-- * Funcionário não vê custo: a coluna cost_cents não tem GRANT de leitura; quem pode ver custo
--   lê por product_costs().
-- * Saldo = soma de stock_movements, mantido em stock_levels por trigger. Movimento não se altera
--   nem se apaga: correção é um movimento novo.
-- * Ajuste e entrada manual só pelo dono, salvo permissão (settings.permissions.adjust_stock).

-- ---------------------------------------------------------------------------
-- Permissões e escrita
-- ---------------------------------------------------------------------------

-- settings só muda por set_company_settings (valida as chaves); o resto do cadastro o dono edita direto.
revoke update on public.companies from authenticated;
grant update (name, document, segment, logo_url, phone, email) on public.companies to authenticated;

-- Dono pode tudo; funcionário só o que o dono liberou em settings.permissions.
create or replace function public.can(p_company uuid, p_perm text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role(p_company, 'owner')
    or (
      public.is_member(p_company)
      and p_perm in ('cancel_sales', 'adjust_stock', 'edit_products', 'see_costs')
      and coalesce((
        select (c.settings -> 'permissions' ->> p_perm)::boolean
        from public.companies c where c.id = p_company
      ), false)
    );
$$;

-- Pode gravar dados na empresa? Na Fase 2 passa a olhar também a assinatura (teste vencido = só leitura).
create or replace function public.can_write(p_company uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_member(p_company);
$$;

-- Política de venda sem saldo: 'warn' (padrão, avisa e deixa vender) ou 'block'.
create or replace function public.stock_policy(p_company uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when c.settings ->> 'stock_policy' = 'block' then 'block' else 'warn' end
  from public.companies c where c.id = p_company;
$$;

-- Configurações que só o dono muda (política de estoque e permissões do funcionário).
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
      if v_perm not in ('cancel_sales', 'adjust_stock', 'edit_products', 'see_costs') then
        raise exception 'Permissão desconhecida: %', v_perm using errcode = '22023';
      end if;
      if jsonb_typeof(p_settings -> 'permissions' -> v_perm) <> 'boolean' then
        raise exception 'Permissão % precisa ser sim ou não.', v_perm using errcode = '22023';
      end if;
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
-- Categorias
-- ---------------------------------------------------------------------------

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  kind text not null default 'product' check (kind in ('product', 'supply', 'service')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);

create index categories_company_idx on public.categories (company_id);
create unique index categories_nome_unico on public.categories (company_id, kind, lower(btrim(name)));

create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Produtos, insumos e serviços
-- ---------------------------------------------------------------------------

create table public.products (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  kind text not null default 'product' check (kind in ('product', 'supply', 'service')),
  name text not null check (length(btrim(name)) between 2 and 120),
  sku text check (sku is null or length(sku) <= 60),
  category_id uuid references public.categories (id) on delete set null,
  unit text not null default 'un' check (unit in ('un', 'kg', 'g', 'l', 'ml', 'm', 'cx', 'pct')),
  price_cents bigint not null default 0 check (price_cents >= 0),
  cost_cents bigint not null default 0 check (cost_cents >= 0),
  min_stock numeric(14, 3) not null default 0 check (min_stock >= 0),
  photo_url text,
  description text check (description is null or length(description) <= 1000),
  track_stock boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  -- serviço não tem estoque
  constraint products_servico_sem_estoque check (kind <> 'service' or not track_stock)
);

create index products_company_idx on public.products (company_id);
create index products_category_idx on public.products (category_id);
create index products_nome_idx on public.products (company_id, lower(name));
create unique index products_sku_unico on public.products (company_id, lower(sku)) where sku is not null and sku <> '';

create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- A categoria precisa ser da mesma empresa do produto.
create or replace function public.check_product_category()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.category_id is not null and not exists (
    select 1 from public.categories c where c.id = new.category_id and c.company_id = new.company_id
  ) then
    raise exception 'Categoria de outra empresa.' using errcode = '23503';
  end if;
  if new.kind = 'service' then
    new.track_stock := false;
  end if;
  return new;
end;
$$;

create trigger products_check_category before insert or update on public.products
  for each row execute function public.check_product_category();

-- ---------------------------------------------------------------------------
-- Estoque
-- ---------------------------------------------------------------------------

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  quantity numeric(14, 3) not null check (quantity <> 0),
  kind text not null check (kind in ('initial', 'entry', 'sale', 'purchase', 'adjustment', 'reversal', 'count')),
  reason text check (reason is null or reason in ('loss', 'breakage', 'count', 'other')),
  note text check (note is null or length(note) <= 300),
  ref_type text check (ref_type is null or ref_type in ('sale', 'purchase', 'adjustment', 'import')),
  ref_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  constraint stock_movements_ajuste_com_motivo check (kind <> 'adjustment' or reason is not null)
);

create index stock_movements_company_idx on public.stock_movements (company_id);
create index stock_movements_product_idx on public.stock_movements (product_id, created_at desc);
create index stock_movements_ref_idx on public.stock_movements (ref_type, ref_id);

create table public.stock_levels (
  product_id uuid primary key references public.products (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  quantity numeric(14, 3) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);

create index stock_levels_company_idx on public.stock_levels (company_id);

-- Cada movimento soma no saldo. O movimento precisa ser da mesma empresa do produto.
create or replace function public.apply_stock_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.products p where p.id = new.product_id and p.company_id = new.company_id
  ) then
    raise exception 'Produto de outra empresa.' using errcode = '23503';
  end if;
  insert into public.stock_levels (product_id, company_id, quantity)
  values (new.product_id, new.company_id, new.quantity)
  on conflict (product_id) do update
    set quantity = public.stock_levels.quantity + excluded.quantity, updated_at = now();
  return new;
end;
$$;

create trigger stock_movements_apply after insert on public.stock_movements
  for each row execute function public.apply_stock_movement();

-- Movimento é histórico: não muda nem some (a não ser junto com a empresa inteira).
create or replace function public.forbid_movement_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from public.companies c where c.id = old.company_id) then
    return old;
  end if;
  raise exception 'Movimento de estoque não pode ser alterado nem apagado. Faça um ajuste.' using errcode = '42501';
end;
$$;

create trigger stock_movements_imutavel before update or delete on public.stock_movements
  for each row execute function public.forbid_movement_change();

-- Entrada manual (kind 'entry', quantidade positiva) ou ajuste com motivo (kind 'adjustment', +/-).
create or replace function public.adjust_stock(
  p_product uuid,
  p_quantity numeric,
  p_kind text default 'adjustment',
  p_reason text default null,
  p_note text default null
)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prod public.products;
  v_saldo numeric;
begin
  select * into v_prod from public.products where id = p_product;
  if not found or not public.is_member(v_prod.company_id) then
    raise exception 'Produto não encontrado.' using errcode = '42501';
  end if;
  if not public.module_enabled(v_prod.company_id, 'stock') then
    raise exception 'O módulo Estoque está desligado.' using errcode = '42501';
  end if;
  if not public.can_write(v_prod.company_id) or not public.can(v_prod.company_id, 'adjust_stock') then
    raise exception 'Só o dono pode mexer no estoque, ou quem ele liberou.' using errcode = '42501';
  end if;
  if not v_prod.track_stock then
    raise exception 'Este item não controla estoque.' using errcode = '22023';
  end if;
  if p_quantity is null or p_quantity = 0 then
    raise exception 'Informe a quantidade.' using errcode = '22023';
  end if;
  if p_kind = 'entry' then
    if p_quantity < 0 then
      raise exception 'Entrada precisa ser uma quantidade positiva.' using errcode = '22023';
    end if;
  elsif p_kind = 'adjustment' then
    if p_reason is null or p_reason not in ('loss', 'breakage', 'count', 'other') then
      raise exception 'Escolha o motivo do ajuste.' using errcode = '22023';
    end if;
    if p_reason = 'other' and length(btrim(coalesce(p_note, ''))) < 3 then
      raise exception 'Explique o motivo do ajuste.' using errcode = '22023';
    end if;
  else
    raise exception 'Tipo de movimento inválido.' using errcode = '22023';
  end if;

  insert into public.stock_movements (company_id, product_id, quantity, kind, reason, note, ref_type)
  values (v_prod.company_id, v_prod.id, p_quantity, p_kind,
          case when p_kind = 'adjustment' then p_reason end,
          nullif(btrim(coalesce(p_note, '')), ''), 'adjustment');

  select quantity into v_saldo from public.stock_levels where product_id = v_prod.id;
  return v_saldo;
end;
$$;

-- Saldo inicial no cadastro do produto (quem pode editar produto pode lançar o saldo inicial,
-- uma vez só: depois disso, só entrada ou ajuste).
create or replace function public.set_initial_stock(p_product uuid, p_quantity numeric)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prod public.products;
begin
  select * into v_prod from public.products where id = p_product;
  if not found or not public.is_member(v_prod.company_id) then
    raise exception 'Produto não encontrado.' using errcode = '42501';
  end if;
  if not public.can_write(v_prod.company_id) or not public.can(v_prod.company_id, 'edit_products') then
    raise exception 'Você não pode cadastrar produtos nesta empresa.' using errcode = '42501';
  end if;
  if not v_prod.track_stock or coalesce(p_quantity, 0) = 0 then
    return 0;
  end if;
  if p_quantity < 0 then
    raise exception 'O saldo inicial não pode ser negativo.' using errcode = '22023';
  end if;
  if exists (select 1 from public.stock_movements m where m.product_id = p_product) then
    raise exception 'Este produto já tem movimentos. Use entrada ou ajuste.' using errcode = '23514';
  end if;
  insert into public.stock_movements (company_id, product_id, quantity, kind, ref_type)
  values (v_prod.company_id, v_prod.id, p_quantity, 'initial', 'adjustment');
  return p_quantity;
end;
$$;

-- Custos dos produtos: só para o dono ou quem pode ver custo.
create or replace function public.product_costs(p_company uuid)
returns table (product_id uuid, cost_cents bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.cost_cents
  from public.products p
  where p.company_id = p_company
    and public.can(p_company, 'see_costs')
    and public.module_enabled(p_company, 'products');
$$;

-- Produto com movimento não se apaga (inativa); sem movimento, pode excluir. A FK de
-- stock_movements (restrict) já garante; esta função diz em português se dá para excluir.
create or replace function public.product_has_history(p_product uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.stock_movements m where m.product_id = p_product)
  and exists (select 1 from public.products p where p.id = p_product and public.is_member(p.company_id));
$$;

-- ---------------------------------------------------------------------------
-- Fotos dos produtos (Storage): pasta = id da empresa
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-photos', 'product-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create or replace function public.storage_company(p_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return split_part(p_name, '/', 1)::uuid;
exception when others then
  return null;
end;
$$;

create policy "product-photos: membros enviam" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-photos' and public.can(public.storage_company(name), 'edit_products'));
create policy "product-photos: membros trocam" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-photos' and public.can(public.storage_company(name), 'edit_products'));
create policy "product-photos: membros apagam" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-photos' and public.can(public.storage_company(name), 'edit_products'));

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;
alter table public.stock_levels enable row level security;

create policy "categories: membros leem" on public.categories
  for select to authenticated using (public.module_enabled(company_id, 'products'));
create policy "categories: quem edita produtos cria" on public.categories
  for insert to authenticated
  with check (public.module_enabled(company_id, 'products') and public.can_write(company_id) and public.can(company_id, 'edit_products'));
create policy "categories: quem edita produtos altera" on public.categories
  for update to authenticated
  using (public.module_enabled(company_id, 'products') and public.can(company_id, 'edit_products'))
  with check (public.can_write(company_id) and public.can(company_id, 'edit_products'));
create policy "categories: dono apaga" on public.categories
  for delete to authenticated using (public.has_role(company_id, 'owner'));

create policy "products: membros leem" on public.products
  for select to authenticated using (public.module_enabled(company_id, 'products'));
create policy "products: quem edita produtos cria" on public.products
  for insert to authenticated
  with check (public.module_enabled(company_id, 'products') and public.can_write(company_id) and public.can(company_id, 'edit_products'));
create policy "products: quem edita produtos altera" on public.products
  for update to authenticated
  using (public.module_enabled(company_id, 'products') and public.can(company_id, 'edit_products'))
  with check (public.can_write(company_id) and public.can(company_id, 'edit_products'));
create policy "products: dono apaga" on public.products
  for delete to authenticated using (public.has_role(company_id, 'owner'));

create policy "stock_movements: membros leem com Estoque ligado" on public.stock_movements
  for select to authenticated using (public.module_enabled(company_id, 'stock'));

create policy "stock_levels: membros leem" on public.stock_levels
  for select to authenticated using (public.module_enabled(company_id, 'products'));

-- ---------------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------------

revoke all on public.categories, public.products, public.stock_movements, public.stock_levels
  from public, anon, authenticated;

grant select, delete on public.categories to authenticated;
grant insert (company_id, name, kind) on public.categories to authenticated;
grant update (name, active) on public.categories to authenticated;

-- products: tudo menos cost_cents na leitura (custo só por product_costs()).
grant select (id, company_id, kind, name, sku, category_id, unit, price_cents, min_stock, photo_url,
              description, track_stock, active, created_at, updated_at, created_by)
  on public.products to authenticated;
grant insert (id, company_id, kind, name, sku, category_id, unit, price_cents, cost_cents, min_stock,
              photo_url, description, track_stock, active)
  on public.products to authenticated;
grant update (kind, name, sku, category_id, unit, price_cents, cost_cents, min_stock, photo_url,
              description, track_stock, active)
  on public.products to authenticated;
grant delete on public.products to authenticated;

grant select on public.stock_movements, public.stock_levels to authenticated;

revoke all on function
  public.can(uuid, text), public.can_write(uuid), public.stock_policy(uuid),
  public.set_company_settings(uuid, jsonb), public.adjust_stock(uuid, numeric, text, text, text),
  public.set_initial_stock(uuid, numeric), public.product_costs(uuid), public.product_has_history(uuid),
  public.apply_stock_movement(), public.forbid_movement_change(), public.check_product_category(),
  public.storage_company(text)
  from public, anon;

grant execute on function
  public.can(uuid, text), public.can_write(uuid), public.stock_policy(uuid),
  public.set_company_settings(uuid, jsonb), public.adjust_stock(uuid, numeric, text, text, text),
  public.set_initial_stock(uuid, numeric), public.product_costs(uuid), public.product_has_history(uuid),
  public.storage_company(text)
  to authenticated;
