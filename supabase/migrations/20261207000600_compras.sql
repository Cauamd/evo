-- Fase 2, T1: fornecedores, compras com entrada no estoque e custo médio, e "o que repor".
-- ADR 0011. Regras:
-- 1. Compra registrada dá entrada no estoque (ao receber) e pode atualizar o custo (custo médio
--    ponderado entre o saldo que existia e o que entrou; decisão do dono do produto, 07/12/2026).
-- 2. Compra mostra custo: ler e registrar exige ver custo (dono, ou funcionário com see_costs).
-- 3. Cancelar compra recebida estorna o estoque. O custo médio não volta (fica no histórico).
-- 4. "O que repor": produtos abaixo do mínimo; sugestão = 2 × mínimo − saldo.

-- ---------------------------------------------------------------------------
-- Fornecedores
-- ---------------------------------------------------------------------------

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 120),
  phone text check (phone is null or phone ~ '^[0-9]{10,13}$'),
  link text check (link is null or length(link) <= 500),
  -- Onde comprar cada item: [{ "name": "...", "channel": "shopee", "url": "https://..." }]
  links jsonb not null default '[]'::jsonb check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 50),
  notes text check (notes is null or length(notes) <= 2000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);

create index suppliers_company_idx on public.suppliers (company_id);
create index suppliers_nome_idx on public.suppliers (company_id, lower(name));

create trigger suppliers_updated_at before update on public.suppliers
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Compras
-- ---------------------------------------------------------------------------

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  number bigint not null,
  supplier_id uuid references public.suppliers (id) on delete restrict,
  status text not null default 'open' check (status in ('open', 'canceled')),
  purchased_at date not null default (now() at time zone 'America/Sao_Paulo')::date,
  total_cents bigint not null check (total_cents >= 0),
  payment_method text check (payment_method is null or length(btrim(payment_method)) between 1 and 40),
  installments int check (installments is null or installments between 1 and 48),
  due_date date,
  paid_at timestamptz,
  received_at timestamptz,
  update_cost boolean not null default false,
  notes text check (notes is null or length(notes) <= 500),
  cancel_reason text,
  canceled_at timestamptz,
  canceled_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  unique (company_id, number),
  constraint purchases_cancelada_com_motivo check (
    status <> 'canceled' or (cancel_reason is not null and canceled_at is not null)
  )
);

create index purchases_company_idx on public.purchases (company_id, purchased_at desc);
create index purchases_supplier_idx on public.purchases (supplier_id) where supplier_id is not null;

create table public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  purchase_id uuid not null references public.purchases (id) on delete cascade,
  position int not null,
  product_id uuid references public.products (id) on delete restrict,
  description text not null check (length(btrim(description)) between 1 and 160),
  quantity numeric(14, 3) not null check (quantity > 0),
  unit_cost_cents bigint not null check (unit_cost_cents >= 0),
  total_cents bigint not null check (total_cents >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);

create index purchase_items_company_idx on public.purchase_items (company_id);
create index purchase_items_purchase_idx on public.purchase_items (purchase_id);
create index purchase_items_product_idx on public.purchase_items (product_id) where product_id is not null;

create trigger purchases_updated_at before update on public.purchases
  for each row execute function public.set_updated_at();
create trigger purchase_items_updated_at before update on public.purchase_items
  for each row execute function public.set_updated_at();

-- Quem mexe com compras: módulo ligado, pode escrever e pode ver custo.
create or replace function public.can_purchase(p_company uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.module_enabled(p_company, 'purchases') and public.can(p_company, 'see_costs');
$$;

-- ---------------------------------------------------------------------------
-- Receber: entrada no estoque e custo médio
-- ---------------------------------------------------------------------------

create or replace function public.apply_purchase_receipt(p_purchase uuid, p_update_cost boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pur public.purchases;
  v_item public.purchase_items;
  v_prod public.products;
  v_saldo numeric;
begin
  select * into v_pur from public.purchases where id = p_purchase for update;
  for v_item in
    select * from public.purchase_items where purchase_id = p_purchase and product_id is not null order by position
  loop
    select * into v_prod from public.products where id = v_item.product_id for update;
    if p_update_cost then
      select greatest(coalesce(l.quantity, 0), 0) into v_saldo
      from public.products p left join public.stock_levels l on l.product_id = p.id
      where p.id = v_prod.id;
      if not v_prod.track_stock then
        v_saldo := 0;
      end if;
      update public.products
      set cost_cents = round((v_saldo * v_prod.cost_cents + v_item.quantity * v_item.unit_cost_cents)
                             / (v_saldo + v_item.quantity))::bigint
      where id = v_prod.id;
    end if;
    if v_prod.track_stock then
      insert into public.stock_movements (company_id, product_id, quantity, kind, ref_type, ref_id, note)
      values (v_pur.company_id, v_prod.id, v_item.quantity, 'purchase', 'purchase', v_pur.id,
              'Compra #' || v_pur.number);
    end if;
  end loop;
  update public.purchases set received_at = now(), update_cost = p_update_cost where id = p_purchase;
end;
$$;

-- Registra a compra (e, se pedido, já recebe e marca paga). Devolve o id.
-- p_purchase: { id?, supplier_id?, purchased_at?, payment_method?, installments?, due_date?, notes?,
--   paid?, receive?, update_cost?, items: [{ product_id?, description?, quantity, unit_cost_cents }] }
create or replace function public.create_purchase(p_company uuid, p_purchase jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := coalesce(nullif(p_purchase ->> 'id', '')::uuid, gen_random_uuid());
  v_supplier uuid := nullif(p_purchase ->> 'supplier_id', '')::uuid;
  v_item jsonb;
  v_prod public.products;
  v_pos int := 0;
  v_total bigint := 0;
  v_qtd numeric;
  v_custo bigint;
  v_desc text;
begin
  if not public.can_write(p_company) or not public.can_purchase(p_company) then
    raise exception 'Você não pode registrar compras nesta empresa.' using errcode = '42501';
  end if;
  if exists (select 1 from public.purchases where id = v_id) then
    if exists (select 1 from public.purchases where id = v_id and company_id = p_company) then
      return v_id; -- reenvio da mesma compra
    end if;
    raise exception 'Compra duplicada.' using errcode = '23505';
  end if;
  if v_supplier is not null and not exists (select 1 from public.suppliers where id = v_supplier and company_id = p_company) then
    raise exception 'Fornecedor não encontrado.' using errcode = '23503';
  end if;
  if jsonb_typeof(p_purchase -> 'items') <> 'array' or jsonb_array_length(p_purchase -> 'items') = 0 then
    raise exception 'Coloque pelo menos um item na compra.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_purchase -> 'items') > 300 then
    raise exception 'Compra com itens demais.' using errcode = '22023';
  end if;

  insert into public.purchases (id, company_id, number, supplier_id, purchased_at, total_cents, payment_method,
                                installments, due_date, notes, paid_at)
  values (v_id, p_company, public.next_number(p_company, 'purchase'), v_supplier,
          coalesce(nullif(p_purchase ->> 'purchased_at', '')::date, (now() at time zone 'America/Sao_Paulo')::date),
          0,
          nullif(btrim(coalesce(p_purchase ->> 'payment_method', '')), ''),
          nullif(p_purchase ->> 'installments', '')::int,
          nullif(p_purchase ->> 'due_date', '')::date,
          nullif(btrim(coalesce(p_purchase ->> 'notes', '')), ''),
          case when coalesce((p_purchase ->> 'paid')::boolean, false) then now() end);

  for v_item in select * from jsonb_array_elements(p_purchase -> 'items') loop
    v_pos := v_pos + 1;
    v_qtd := (v_item ->> 'quantity')::numeric;
    v_custo := coalesce((v_item ->> 'unit_cost_cents')::bigint, 0);
    if v_qtd is null or v_qtd <= 0 then
      raise exception 'Item %: a quantidade precisa ser maior que zero.', v_pos using errcode = '22023';
    end if;
    if v_custo < 0 then
      raise exception 'Item %: o custo não pode ser negativo.', v_pos using errcode = '22023';
    end if;
    v_desc := nullif(btrim(coalesce(v_item ->> 'description', '')), '');
    v_prod := null;
    if nullif(v_item ->> 'product_id', '') is not null then
      select * into v_prod from public.products
      where id = (v_item ->> 'product_id')::uuid and company_id = p_company;
      if not found then
        raise exception 'Item %: produto não encontrado.', v_pos using errcode = '23503';
      end if;
      if v_qtd <> trunc(v_qtd) and v_prod.unit in ('un', 'cx', 'pct') then
        raise exception 'Item %: % é vendido por unidade inteira.', v_pos, v_prod.name using errcode = '22023';
      end if;
      v_desc := coalesce(v_desc, v_prod.name);
    end if;
    if v_desc is null then
      raise exception 'Item %: escolha um produto ou escreva a descrição.', v_pos using errcode = '22023';
    end if;
    insert into public.purchase_items (company_id, purchase_id, position, product_id, description, quantity,
                                       unit_cost_cents, total_cents)
    values (p_company, v_id, v_pos, v_prod.id, left(v_desc, 160), v_qtd, v_custo, round(v_qtd * v_custo)::bigint);
    v_total := v_total + round(v_qtd * v_custo)::bigint;
  end loop;

  update public.purchases set total_cents = v_total where id = v_id;

  if coalesce((p_purchase ->> 'receive')::boolean, false) then
    if not public.module_enabled(p_company, 'stock') then
      raise exception 'Ligue o módulo Estoque para dar entrada.' using errcode = '42501';
    end if;
    perform public.apply_purchase_receipt(v_id, coalesce((p_purchase ->> 'update_cost')::boolean, false));
  end if;
  return v_id;
end;
$$;

-- Recebe uma compra registrada antes: entrada no estoque e, se pedido, custo médio.
create or replace function public.receive_purchase(p_purchase uuid, p_update_cost boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pur public.purchases;
begin
  select * into v_pur from public.purchases where id = p_purchase;
  if not found or not public.is_member(v_pur.company_id) then
    raise exception 'Compra não encontrada.' using errcode = '42501';
  end if;
  if not public.can_write(v_pur.company_id) or not public.can_purchase(v_pur.company_id) then
    raise exception 'Você não pode receber compras nesta empresa.' using errcode = '42501';
  end if;
  if not public.module_enabled(v_pur.company_id, 'stock') then
    raise exception 'Ligue o módulo Estoque para dar entrada.' using errcode = '42501';
  end if;
  if v_pur.status = 'canceled' then
    raise exception 'Esta compra foi cancelada.' using errcode = '23514';
  end if;
  if v_pur.received_at is not null then
    raise exception 'Esta compra já foi recebida.' using errcode = '23514';
  end if;
  perform public.apply_purchase_receipt(p_purchase, coalesce(p_update_cost, false));
end;
$$;

-- Marca a compra como paga ou volta para a pagar.
create or replace function public.set_purchase_paid(p_purchase uuid, p_paid boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pur public.purchases;
begin
  select * into v_pur from public.purchases where id = p_purchase;
  if not found or not public.is_member(v_pur.company_id) then
    raise exception 'Compra não encontrada.' using errcode = '42501';
  end if;
  if not public.can_write(v_pur.company_id) or not public.can_purchase(v_pur.company_id) then
    raise exception 'Você não pode mudar compras nesta empresa.' using errcode = '42501';
  end if;
  if v_pur.status = 'canceled' then
    raise exception 'Esta compra foi cancelada.' using errcode = '23514';
  end if;
  update public.purchases set paid_at = case when p_paid then coalesce(paid_at, now()) end where id = p_purchase;
end;
$$;

-- Cancela com motivo. Se já tinha entrado no estoque, estorna. O custo médio não volta.
create or replace function public.cancel_purchase(p_purchase uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pur public.purchases;
  v_item public.purchase_items;
begin
  select * into v_pur from public.purchases where id = p_purchase for update;
  if not found or not public.is_member(v_pur.company_id) then
    raise exception 'Compra não encontrada.' using errcode = '42501';
  end if;
  if not public.can_write(v_pur.company_id) or not public.can_purchase(v_pur.company_id) then
    raise exception 'Você não pode cancelar compras nesta empresa.' using errcode = '42501';
  end if;
  if v_pur.status = 'canceled' then
    raise exception 'Esta compra já foi cancelada.' using errcode = '23514';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Escreva o motivo do cancelamento.' using errcode = '22023';
  end if;

  if v_pur.received_at is not null then
    for v_item in
      select i.* from public.purchase_items i join public.products p on p.id = i.product_id
      where i.purchase_id = p_purchase and p.track_stock
    loop
      insert into public.stock_movements (company_id, product_id, quantity, kind, ref_type, ref_id, note)
      values (v_pur.company_id, v_item.product_id, -v_item.quantity, 'reversal', 'purchase', v_pur.id,
              'Cancelamento da compra #' || v_pur.number);
    end loop;
  end if;

  update public.purchases
  set status = 'canceled', cancel_reason = btrim(p_reason), canceled_at = now(), canceled_by = auth.uid()
  where id = p_purchase;
end;
$$;

-- ---------------------------------------------------------------------------
-- O que repor
-- ---------------------------------------------------------------------------

-- Produtos com estoque controlado abaixo do mínimo. Sugestão = 2 × mínimo − saldo (decisão de 07/12/2026).
-- Traz o último fornecedor de quem pode ver compras.
create or replace function public.restock_list(p_company uuid)
returns table (
  product_id uuid,
  name text,
  kind text,
  unit text,
  quantity numeric,
  min_stock numeric,
  suggested numeric,
  last_supplier_id uuid,
  last_supplier_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ve_compras boolean := public.can_purchase(p_company);
begin
  if not public.module_enabled(p_company, 'stock') then
    raise exception 'O módulo Estoque está desligado.' using errcode = '42501';
  end if;
  return query
  select p.id, p.name, p.kind, p.unit, coalesce(l.quantity, 0), p.min_stock,
         case when p.unit in ('un', 'cx', 'pct') then ceil(2 * p.min_stock - coalesce(l.quantity, 0))
              else 2 * p.min_stock - coalesce(l.quantity, 0) end,
         case when v_ve_compras then ult.supplier_id end,
         case when v_ve_compras then ult.supplier_name end
  from public.products p
  left join public.stock_levels l on l.product_id = p.id
  left join lateral (
    select pu.supplier_id, s.name as supplier_name
    from public.purchase_items i
    join public.purchases pu on pu.id = i.purchase_id and pu.status <> 'canceled'
    left join public.suppliers s on s.id = pu.supplier_id
    where i.product_id = p.id
    order by pu.purchased_at desc, pu.number desc
    limit 1
  ) ult on true
  where p.company_id = p_company and p.active and p.track_stock and p.min_stock > 0
    and coalesce(l.quantity, 0) < p.min_stock
  order by (coalesce(l.quantity, 0) / nullif(p.min_stock, 0)) asc, p.name;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.suppliers enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;

-- Fornecedor não tem custo: quem é da empresa e tem Compras ligado lê; quem mexe com compras altera.
create policy "suppliers: membros leem com Compras ligado" on public.suppliers
  for select to authenticated using (public.module_enabled(company_id, 'purchases'));
create policy "suppliers: quem compra cadastra" on public.suppliers
  for insert to authenticated with check (public.can_purchase(company_id) and public.can_write(company_id));
create policy "suppliers: quem compra altera" on public.suppliers
  for update to authenticated using (public.can_purchase(company_id)) with check (public.can_write(company_id));
create policy "suppliers: dono apaga" on public.suppliers
  for delete to authenticated using (public.has_role(company_id, 'owner'));

-- Compra tem custo: só quem pode ver custo lê. Escrita só pelas funções.
create policy "purchases: quem compra lê" on public.purchases
  for select to authenticated using (public.can_purchase(company_id));
create policy "purchase_items: quem compra lê" on public.purchase_items
  for select to authenticated using (public.can_purchase(company_id));

revoke all on public.suppliers, public.purchases, public.purchase_items from public, anon, authenticated;
grant select, delete on public.suppliers to authenticated;
grant insert (id, company_id, name, phone, link, links, notes, active) on public.suppliers to authenticated;
grant update (name, phone, link, links, notes, active) on public.suppliers to authenticated;
grant select on public.purchases, public.purchase_items to authenticated;

revoke all on function
  public.can_purchase(uuid), public.apply_purchase_receipt(uuid, boolean), public.create_purchase(uuid, jsonb),
  public.receive_purchase(uuid, boolean), public.set_purchase_paid(uuid, boolean),
  public.cancel_purchase(uuid, text), public.restock_list(uuid)
  from public, anon, authenticated;
grant execute on function
  public.can_purchase(uuid), public.create_purchase(uuid, jsonb), public.receive_purchase(uuid, boolean),
  public.set_purchase_paid(uuid, boolean), public.cancel_purchase(uuid, text), public.restock_list(uuid)
  to authenticated;
