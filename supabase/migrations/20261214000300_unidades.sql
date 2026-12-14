-- F4 T4a: Unidades (filiais). Cada empresa tem uma "Unidade principal" e pode ter outras conforme o plano
-- (Deluxe: 2). Vendas, movimentos de estoque, caixas e compras ficam numa unidade; o saldo é guardado por
-- produto e unidade (o total em stock_levels continua sendo a soma).
--
-- A unidade de cada gravação vem, nesta ordem: do valor enviado; do documento de origem (movimento de uma venda
-- ou compra fica na unidade dela); da "unidade em uso" da pessoa (company_members.unit_id, escolhida no seletor);
-- da unidade principal. Assim as funções que o app já chama (create_sale, caixa, ajuste) continuam iguais.

-- ---------------------------------------------------------------------------
-- Tabela e limite do plano
-- ---------------------------------------------------------------------------

create table public.units (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 60),
  address text check (address is null or length(address) <= 200),
  manager_name text check (manager_name is null or length(manager_name) <= 80),
  is_main boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  constraint units_principal_ativa check (not is_main or active)
);
create index units_company_idx on public.units (company_id);
create unique index units_one_main on public.units (company_id) where is_main;
create trigger units_updated_at before update on public.units for each row execute function public.set_updated_at();

alter table public.plan_limits add column units int check (units is null or units >= 1);
update public.plan_limits set units = case plan when 'deluxe' then 2 else 1 end;

create or replace function public.units_plan_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit int;
  v_used int;
begin
  if tg_op = 'UPDATE' and (old.active or not new.active) then
    return new;
  end if;
  if new.is_main then
    return new;
  end if;
  select l.units into v_limit from public.plan_limits l where l.plan = public.current_plan(new.company_id);
  if v_limit is null then
    return new;
  end if;
  select count(*) into v_used from public.units where company_id = new.company_id and active and id <> new.id;
  if v_used >= v_limit then
    raise exception 'Limite do plano atingido (% de %). Faça upgrade para continuar.', v_used, v_limit
      using errcode = '53400', hint = 'units';
  end if;
  return new;
end;
$$;
revoke all on function public.units_plan_limit() from public, anon, authenticated;
create trigger units_plan_limit before insert or update of active on public.units
  for each row execute function public.units_plan_limit();

alter table public.units enable row level security;
create policy "units: membros leem" on public.units for select to authenticated
  using (public.is_member(company_id));
create policy "units: dono cadastra" on public.units for insert to authenticated
  with check (public.has_role(company_id, 'owner') and public.can_write(company_id) and not is_main);
create policy "units: dono edita" on public.units for update to authenticated
  using (public.has_role(company_id, 'owner'))
  with check (public.has_role(company_id, 'owner') and public.can_write(company_id));
grant select, insert, update on public.units to authenticated;

-- A principal não troca de lugar nem é desligada.
create or replace function public.units_guard_main()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.is_main is distinct from new.is_main then
    raise exception 'A unidade principal não pode ser trocada.' using errcode = '22023';
  end if;
  if old.company_id is distinct from new.company_id then
    raise exception 'A unidade não muda de empresa.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger units_guard_main before update on public.units for each row execute function public.units_guard_main();

-- Unidade principal para toda empresa (as de hoje e as novas).
insert into public.units (company_id, name, is_main, created_by)
select c.id, 'Unidade principal', true, null from public.companies c;

create or replace function public.companies_main_unit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.units (company_id, name, is_main, created_by) values (new.id, 'Unidade principal', true, null);
  return new;
end;
$$;
revoke all on function public.companies_main_unit() from public, anon, authenticated;
create trigger companies_main_unit after insert on public.companies
  for each row execute function public.companies_main_unit();

-- ---------------------------------------------------------------------------
-- Unidade em uso
-- ---------------------------------------------------------------------------

alter table public.company_members add column unit_id uuid references public.units (id) on delete set null;

create or replace function public.main_unit(p_company uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.units where company_id = p_company and is_main;
$$;

create or replace function public.current_unit(p_company uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select m.unit_id from public.company_members m
     join public.units u on u.id = m.unit_id and u.active and u.company_id = p_company
     where m.company_id = p_company and m.user_id = auth.uid()),
    public.main_unit(p_company));
$$;
revoke all on function public.main_unit(uuid), public.current_unit(uuid) from public, anon;
grant execute on function public.main_unit(uuid), public.current_unit(uuid) to authenticated;

-- Escolhe a unidade em uso (null = todas, e o que for gravado vai para a principal).
create or replace function public.set_my_unit(p_company uuid, p_unit uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_member(p_company) then
    raise exception 'Você não faz parte desta empresa.' using errcode = '42501';
  end if;
  if p_unit is not null and not exists (select 1 from public.units where id = p_unit and company_id = p_company and active) then
    raise exception 'Unidade não encontrada.' using errcode = '22023';
  end if;
  update public.company_members set unit_id = p_unit where company_id = p_company and user_id = auth.uid();
end;
$$;
revoke all on function public.set_my_unit(uuid, uuid) from public, anon;
grant execute on function public.set_my_unit(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- unit_id nas tabelas de movimento
-- ---------------------------------------------------------------------------

alter table public.sales add column unit_id uuid references public.units (id);
alter table public.stock_movements add column unit_id uuid references public.units (id);
alter table public.cash_sessions add column unit_id uuid references public.units (id);
alter table public.purchases add column unit_id uuid references public.units (id);
-- Na equipe, sem unidade = trabalha em todas.
alter table public.employees add column unit_id uuid references public.units (id) on delete set null;
grant insert (unit_id) on public.employees to authenticated;
grant update (unit_id) on public.employees to authenticated;

update public.sales s set unit_id = u.id from public.units u where u.company_id = s.company_id and u.is_main;
update public.purchases p set unit_id = u.id from public.units u where u.company_id = p.company_id and u.is_main;
update public.cash_sessions c set unit_id = u.id from public.units u where u.company_id = c.company_id and u.is_main;
alter table public.stock_movements disable trigger stock_movements_imutavel;
update public.stock_movements m set unit_id = u.id from public.units u where u.company_id = m.company_id and u.is_main;
alter table public.stock_movements enable trigger stock_movements_imutavel;

alter table public.sales alter column unit_id set not null;
alter table public.purchases alter column unit_id set not null;
alter table public.cash_sessions alter column unit_id set not null;
alter table public.stock_movements alter column unit_id set not null;

create index sales_unit_idx on public.sales (unit_id, sold_at desc);
create index stock_movements_unit_idx on public.stock_movements (unit_id, product_id);
create index cash_sessions_unit_idx on public.cash_sessions (unit_id);
create index purchases_unit_idx on public.purchases (unit_id);
create index employees_unit_idx on public.employees (unit_id);

-- Um caixa aberto por unidade (antes: por empresa).
drop index public.cash_sessions_one_open;
create unique index cash_sessions_one_open on public.cash_sessions (unit_id) where closed_at is null;

-- Preenche e confere a unidade.
create or replace function public.fill_unit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.unit_id is null and tg_table_name = 'stock_movements' then
    if new.ref_type = 'sale' then
      new.unit_id := (select s.unit_id from public.sales s where s.id = new.ref_id);
    elsif new.ref_type = 'purchase' then
      new.unit_id := (select p.unit_id from public.purchases p where p.id = new.ref_id);
    end if;
  end if;
  if new.unit_id is null and tg_table_name <> 'employees' then
    new.unit_id := public.current_unit(new.company_id);
  end if;
  if new.unit_id is not null and not exists (
    select 1 from public.units u where u.id = new.unit_id and u.company_id = new.company_id
  ) then
    raise exception 'Unidade de outra empresa.' using errcode = '23503';
  end if;
  return new;
end;
$$;
revoke all on function public.fill_unit() from public, anon, authenticated;

create trigger sales_fill_unit before insert or update of unit_id on public.sales for each row execute function public.fill_unit();
create trigger purchases_fill_unit before insert or update of unit_id on public.purchases for each row execute function public.fill_unit();
create trigger cash_sessions_fill_unit before insert or update of unit_id on public.cash_sessions for each row execute function public.fill_unit();
create trigger stock_movements_fill_unit before insert on public.stock_movements for each row execute function public.fill_unit();
create trigger employees_fill_unit before insert or update of unit_id on public.employees for each row execute function public.fill_unit();

-- ---------------------------------------------------------------------------
-- Saldo por unidade
-- ---------------------------------------------------------------------------

create table public.unit_stock_levels (
  product_id uuid not null references public.products (id) on delete cascade,
  unit_id uuid not null references public.units (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  quantity numeric(14, 3) not null default 0,
  updated_at timestamptz not null default now(),
  primary key (product_id, unit_id)
);
create index unit_stock_levels_company_idx on public.unit_stock_levels (company_id);
create index unit_stock_levels_unit_idx on public.unit_stock_levels (unit_id);

insert into public.unit_stock_levels (product_id, unit_id, company_id, quantity)
select m.product_id, m.unit_id, m.company_id, sum(m.quantity)
from public.stock_movements m group by m.product_id, m.unit_id, m.company_id;

alter table public.unit_stock_levels enable row level security;
create policy "unit_stock_levels: quem ve estoque le" on public.unit_stock_levels for select to authenticated
  using (public.module_enabled(company_id, 'products')
    and public.can_screen_any(company_id, array['products', 'sales', 'quotes', 'stock', 'purchases']));
grant select on public.unit_stock_levels to authenticated;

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
  insert into public.unit_stock_levels (product_id, unit_id, company_id, quantity)
  values (new.product_id, new.unit_id, new.company_id, new.quantity)
  on conflict (product_id, unit_id) do update
    set quantity = public.unit_stock_levels.quantity + excluded.quantity, updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Transferência entre unidades
-- ---------------------------------------------------------------------------

alter table public.stock_movements drop constraint stock_movements_kind_check;
alter table public.stock_movements add constraint stock_movements_kind_check
  check (kind in ('initial', 'entry', 'sale', 'purchase', 'adjustment', 'reversal', 'count', 'transfer'));
alter table public.stock_movements drop constraint stock_movements_ref_type_check;
alter table public.stock_movements add constraint stock_movements_ref_type_check
  check (ref_type is null or ref_type in ('sale', 'purchase', 'adjustment', 'import', 'transfer'));

create or replace function public.transfer_stock(p_product uuid, p_from uuid, p_to uuid, p_quantity numeric, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prod public.products;
  v_ref uuid := gen_random_uuid();
  v_saldo numeric;
  v_de text;
  v_para text;
begin
  select * into v_prod from public.products where id = p_product;
  if v_prod.id is null or not public.is_member(v_prod.company_id) then
    raise exception 'Produto não encontrado.' using errcode = '42501';
  end if;
  if not public.can_write(v_prod.company_id) or not public.module_enabled(v_prod.company_id, 'stock') then
    raise exception 'O estoque não está disponível para alteração.' using errcode = '42501';
  end if;
  if not public.can_screen(v_prod.company_id, 'stock', 'edit') then
    raise exception 'Seu acesso não libera esta tela. Peça ao dono.' using errcode = '42501';
  end if;
  if v_prod.kind <> 'product' then
    raise exception 'Serviço não tem estoque.' using errcode = '22023';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Informe uma quantidade maior que zero.' using errcode = '22023';
  end if;
  if p_from = p_to then
    raise exception 'Escolha unidades diferentes.' using errcode = '22023';
  end if;
  select name into v_de from public.units where id = p_from and company_id = v_prod.company_id and active;
  select name into v_para from public.units where id = p_to and company_id = v_prod.company_id and active;
  if v_de is null or v_para is null then
    raise exception 'Unidade não encontrada.' using errcode = '22023';
  end if;
  select coalesce(quantity, 0) into v_saldo from public.unit_stock_levels where product_id = p_product and unit_id = p_from for update;
  if coalesce(v_saldo, 0) < p_quantity then
    raise exception 'Saldo insuficiente em %: tem %.', v_de, coalesce(v_saldo, 0) using errcode = '22023';
  end if;
  insert into public.stock_movements (company_id, product_id, unit_id, quantity, kind, note, ref_type, ref_id)
  values (v_prod.company_id, p_product, p_from, -p_quantity, 'transfer', left(coalesce(nullif(btrim(p_note), ''), 'Para ' || v_para), 300), 'transfer', v_ref),
         (v_prod.company_id, p_product, p_to, p_quantity, 'transfer', left(coalesce(nullif(btrim(p_note), ''), 'De ' || v_de), 300), 'transfer', v_ref);
  perform public.audit_write(v_prod.company_id, 'stock.transfer',
    jsonb_build_object('product_id', p_product, 'name', v_prod.name, 'quantity', p_quantity, 'from', v_de, 'to', v_para, 'note', p_note));
  return v_ref;
end;
$$;
revoke all on function public.transfer_stock(uuid, uuid, uuid, numeric, text) from public, anon;
grant execute on function public.transfer_stock(uuid, uuid, uuid, numeric, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Venda e caixa por unidade
-- ---------------------------------------------------------------------------

do $patch$
declare
  v_def text;
  v_old text;
  r record;
begin
  -- create_sale aceita "unit_id" no pedido (a venda feita offline guarda a unidade de quando foi feita).
  v_def := pg_get_functiondef('public.create_sale(uuid, jsonb)'::regprocedure);
  v_old := v_def;
  v_def := replace(v_def, 'insert into public.sales (id, company_id, number,', 'insert into public.sales (id, company_id, unit_id, number,');
  v_def := replace(v_def, 'values (v_id, p_company, v_number,', 'values (v_id, p_company, nullif(p_sale ->> ''unit_id'', '''')::uuid, v_number,');
  if v_def = v_old or position('unit_id, number' in v_def) = 0 or position('''unit_id''' in v_def) = 0 then
    raise exception 'create_sale: trecho esperado não encontrado';
  end if;
  execute v_def;

  -- O caixa aberto é o da unidade em uso.
  for r in select * from (values
      ('public.open_cash_session(uuid, bigint)'::regprocedure),
      ('public.cash_move(uuid, text, bigint, text)'::regprocedure),
      ('public.close_cash_session(uuid, bigint)'::regprocedure)) as t(f)
  loop
    v_def := pg_get_functiondef(r.f);
    v_old := v_def;
    v_def := replace(v_def, 'cash_sessions where company_id = p_company and closed_at is null',
                            'cash_sessions where company_id = p_company and unit_id = public.current_unit(p_company) and closed_at is null');
    if v_def = v_old then
      raise exception '%: trecho esperado não encontrado', r.f;
    end if;
    execute v_def;
  end loop;

  -- Pagamento de venda entra no caixa da unidade da venda; estorno também.
  v_def := pg_get_functiondef('public.cash_on_sale_payment()'::regprocedure);
  v_old := v_def;
  v_def := replace(v_def, 'cash_sessions where company_id = new.company_id and closed_at is null',
    'cash_sessions where company_id = new.company_id and unit_id = (select s.unit_id from public.sales s where s.id = new.sale_id) and closed_at is null');
  if v_def = v_old then raise exception 'cash_on_sale_payment: trecho esperado não encontrado'; end if;
  execute v_def;

  v_def := pg_get_functiondef('public.cash_on_sale_cancel()'::regprocedure);
  v_old := v_def;
  v_def := replace(v_def, 'cash_sessions where company_id = new.company_id and closed_at is null',
    'cash_sessions where company_id = new.company_id and unit_id = new.unit_id and closed_at is null');
  if v_def = v_old then raise exception 'cash_on_sale_cancel: trecho esperado não encontrado'; end if;
  execute v_def;

  -- Fiado recebido entra no caixa de quem recebeu.
  v_def := pg_get_functiondef('public.cash_on_receivable_payment()'::regprocedure);
  v_old := v_def;
  v_def := replace(v_def, 'cash_sessions where company_id = new.company_id and closed_at is null',
    'cash_sessions where company_id = new.company_id and unit_id = public.current_unit(new.company_id) and closed_at is null');
  if v_def = v_old then raise exception 'cash_on_receivable_payment: trecho esperado não encontrado'; end if;
  execute v_def;
end;
$patch$;

-- ---------------------------------------------------------------------------
-- Visão por unidade (mês)
-- ---------------------------------------------------------------------------

-- Vendas, lucro bruto e ticket do mês por unidade. Lucro só para quem vê custo.
create or replace function public.units_overview(p_company uuid, p_month date default null)
returns table (unit_id uuid, name text, is_main boolean, sales_count int, total_cents bigint, profit_cents bigint, open_cash boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_mes date := date_trunc('month', coalesce(p_month, (now() at time zone 'America/Sao_Paulo')::date))::date;
  v_ini timestamptz := v_mes::timestamp at time zone 'America/Sao_Paulo';
  v_fim timestamptz := (v_mes + interval '1 month')::timestamp at time zone 'America/Sao_Paulo';
  v_custo boolean := public.can(p_company, 'see_costs');
begin
  if auth.uid() is null or not public.is_member(p_company) then
    raise exception 'Você não faz parte desta empresa.' using errcode = '42501';
  end if;
  if not (public.can(p_company, 'see_reports') or public.can_screen(p_company, 'dashboard')) then
    raise exception 'Seu acesso não libera esta tela. Peça ao dono.' using errcode = '42501';
  end if;
  return query
  select u.id, u.name, u.is_main,
    coalesce(v.qtd, 0)::int, coalesce(v.total, 0)::bigint,
    case when v_custo then coalesce(v.lucro, 0)::bigint end,
    exists (select 1 from public.cash_sessions c where c.unit_id = u.id and c.closed_at is null)
  from public.units u
  left join lateral (
    select count(*) as qtd, sum(s.total_cents) as total,
           sum(s.total_cents - coalesce((select sum(round(i.quantity * i.unit_cost_cents)) from public.sale_items i where i.sale_id = s.id), 0)) as lucro
    from public.sales s
    where s.unit_id = u.id and s.status = 'confirmed' and s.sold_at >= v_ini and s.sold_at < v_fim
  ) v on true
  where u.company_id = p_company and u.active
  order by u.is_main desc, u.name;
end;
$$;
revoke all on function public.units_overview(uuid, date) from public, anon;
grant execute on function public.units_overview(uuid, date) to authenticated;
