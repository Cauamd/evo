-- Fase 2, T3: variações, ficha técnica e custo calculado.
--
-- Variação: um produto filho (parent_id) com tamanho e/ou cor. Cada variação tem preço, código, estoque e
--   custo próprios. O produto "pai" é só o modelo: quando tem variação ativa, não se vende o pai.
-- Ficha técnica: quanto de cada insumo vai em uma unidade vendida (recipe_items). A venda baixa os insumos,
--   e o custo do produto passa a ser a soma da ficha (lido na hora, nunca fica velho).

-- ---------------------------------------------------------------------------
-- Variações
-- ---------------------------------------------------------------------------
alter table public.products
  add column parent_id uuid references public.products (id) on delete restrict,
  add column variant jsonb;

alter table public.products
  add constraint products_variacao_valida check (
    (parent_id is null and variant is null)
    or (parent_id is not null and parent_id <> id and jsonb_typeof(variant) = 'object'
        and (variant ? 'tamanho' or variant ? 'cor')
        and (variant - 'tamanho' - 'cor') = '{}'::jsonb)
  );

create index products_parent_idx on public.products (parent_id) where parent_id is not null;

-- Não repete a mesma combinação de tamanho e cor no mesmo modelo.
create unique index products_variacao_unica on public.products (
  parent_id, lower(coalesce(variant ->> 'tamanho', '')), lower(coalesce(variant ->> 'cor', ''))
) where parent_id is not null;

create or replace function public.check_product_variant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pai public.products;
  v_chave text;
begin
  -- Um modelo com variações não vira variação, e não deixa de ser produto.
  if exists (select 1 from public.products c where c.parent_id = new.id) then
    if new.parent_id is not null then
      raise exception 'Um produto com variações não pode ser variação de outro.' using errcode = '23514';
    end if;
    if new.kind <> 'product' then
      raise exception 'Um produto com variações precisa continuar sendo produto.' using errcode = '23514';
    end if;
  end if;
  if new.parent_id is null then
    return new;
  end if;

  select * into v_pai from public.products where id = new.parent_id;
  if not found or v_pai.company_id <> new.company_id then
    raise exception 'Produto de origem não encontrado.' using errcode = '23503';
  end if;
  if v_pai.parent_id is not null then
    raise exception 'Variação não pode ter variações.' using errcode = '23514';
  end if;
  if v_pai.kind <> 'product' or new.kind <> 'product' then
    raise exception 'Só produtos têm variações.' using errcode = '23514';
  end if;
  for v_chave in select jsonb_object_keys(new.variant) loop
    if jsonb_typeof(new.variant -> v_chave) <> 'string'
       or length(btrim(new.variant ->> v_chave)) not between 1 and 30 then
      raise exception 'Tamanho e cor precisam ter de 1 a 30 letras.' using errcode = '22023';
    end if;
  end loop;
  return new;
end;
$$;

create trigger products_check_variant before insert or update on public.products
  for each row execute function public.check_product_variant();

grant select (parent_id, variant) on public.products to authenticated;
grant insert (parent_id, variant) on public.products to authenticated;
grant update (variant) on public.products to authenticated;

-- ---------------------------------------------------------------------------
-- Ficha técnica
-- ---------------------------------------------------------------------------
create table public.recipe_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  supply_id uuid not null references public.products (id) on delete restrict,
  quantity numeric(14, 3) not null check (quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  constraint recipe_items_unico unique (product_id, supply_id),
  constraint recipe_items_nao_usa_a_si_mesmo check (product_id <> supply_id)
);

create index recipe_items_company_idx on public.recipe_items (company_id);
create index recipe_items_product_idx on public.recipe_items (product_id);
create index recipe_items_supply_idx on public.recipe_items (supply_id);

create trigger recipe_items_updated_at before update on public.recipe_items
  for each row execute function public.set_updated_at();

alter table public.recipe_items enable row level security;

create policy "recipe_items: membros leem" on public.recipe_items
  for select to authenticated using (public.module_enabled(company_id, 'products'));

revoke all on public.recipe_items from public, anon, authenticated;
grant select on public.recipe_items to authenticated;

-- Custo de uma unidade pela ficha (null se o produto não tem ficha). Valor interno: o custo só sai
-- por product_costs(), que confere a permissão de ver custo.
create or replace function public.recipe_cost(p_product uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select round(sum(r.quantity * s.cost_cents))::bigint
  from public.recipe_items r
  join public.products s on s.id = r.supply_id
  where r.product_id = p_product
  having count(*) > 0;
$$;

-- Troca a ficha do produto de uma vez. Lista vazia remove a ficha.
-- p_items: [{ supply_id, quantity }]  (quantidade do insumo, na unidade do insumo, por unidade vendida)
create or replace function public.set_recipe(p_product uuid, p_items jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prod public.products;
  v_item jsonb;
  v_supply public.products;
  v_qty numeric;
  v_vistos uuid[] := '{}';
begin
  select * into v_prod from public.products where id = p_product;
  if not found or not public.is_member(v_prod.company_id) then
    raise exception 'Produto não encontrado.' using errcode = '42501';
  end if;
  if not public.module_enabled(v_prod.company_id, 'products') then
    raise exception 'O módulo Produtos está desligado.' using errcode = '42501';
  end if;
  if not public.can_write(v_prod.company_id) or not public.can(v_prod.company_id, 'edit_products') then
    raise exception 'Você não pode editar produtos nesta empresa.' using errcode = '42501';
  end if;
  if v_prod.kind = 'supply' then
    raise exception 'Insumo não tem ficha técnica.' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_items, '[]'::jsonb)) > 50 then
    raise exception 'Ficha técnica inválida.' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    begin
      v_qty := (v_item ->> 'quantity')::numeric;
      select * into v_supply from public.products
      where id = (v_item ->> 'supply_id')::uuid and company_id = v_prod.company_id;
    exception when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'Ficha técnica inválida.' using errcode = '22023';
    end;
    if not found or v_supply.kind <> 'supply' then
      raise exception 'Só insumos entram na ficha técnica.' using errcode = '22023';
    end if;
    if v_qty is null or v_qty <= 0 or v_qty > 999999 or round(v_qty, 3) <> v_qty then
      raise exception 'Quantidade inválida em %.', v_supply.name using errcode = '22023';
    end if;
    if v_supply.id = any (v_vistos) then
      raise exception '% aparece duas vezes na ficha.', v_supply.name using errcode = '22023';
    end if;
    v_vistos := v_vistos || v_supply.id;
  end loop;

  delete from public.recipe_items where product_id = p_product;
  for v_item in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    insert into public.recipe_items (company_id, product_id, supply_id, quantity)
    values (v_prod.company_id, p_product, (v_item ->> 'supply_id')::uuid, (v_item ->> 'quantity')::numeric);
  end loop;
end;
$$;

-- Custos dos produtos: o da ficha técnica quando existe; senão o cadastrado. Só para quem vê custo.
create or replace function public.product_costs(p_company uuid)
returns table (product_id uuid, cost_cents bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, coalesce(public.recipe_cost(p.id), p.cost_cents)
  from public.products p
  where p.company_id = p_company
    and public.can(p_company, 'see_costs')
    and public.module_enabled(p_company, 'products');
$$;

-- ---------------------------------------------------------------------------
-- create_sale: variação, insumos da ficha e custo pela ficha
-- ---------------------------------------------------------------------------
create or replace function public.create_sale(p_company uuid, p_sale jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_existente public.sales;
  v_customer uuid;
  v_item jsonb;
  v_pay jsonb;
  v_prod public.products;
  v_qty numeric;
  v_price bigint;
  v_disc bigint;
  v_sur bigint;
  v_bruto bigint;
  v_linha bigint;
  v_subtotal bigint := 0;
  v_sale_disc bigint;
  v_sale_sur bigint;
  v_total bigint;
  v_pagos bigint := 0;
  v_troco bigint := 0;
  v_amount bigint;
  v_received bigint;
  v_method text;
  v_due date;
  v_number bigint;
  v_pos int := 0;
  v_avisos jsonb := '[]'::jsonb;
  v_falta record;
  v_rec record;
  v_gasto numeric;
begin
  if auth.uid() is null or not public.is_member(p_company) then
    raise exception 'Você não faz parte desta empresa.' using errcode = '42501';
  end if;
  if not public.module_enabled(p_company, 'sales') then
    raise exception 'O módulo Vendas está desligado.' using errcode = '42501';
  end if;
  if not public.can_write(p_company) then
    raise exception 'A empresa está só para consulta. Fale com o suporte do Evo.' using errcode = '42501';
  end if;

  begin
    v_id := coalesce(nullif(p_sale ->> 'id', '')::uuid, gen_random_uuid());
    v_customer := nullif(p_sale ->> 'customer_id', '')::uuid;
    v_sale_disc := coalesce((p_sale ->> 'discount_cents')::bigint, 0);
    v_sale_sur := coalesce((p_sale ->> 'surcharge_cents')::bigint, 0);
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'Dados da venda inválidos.' using errcode = '22023';
  end;

  -- Idempotência: a mesma venda reenviada (conexão ruim) devolve a que já existe.
  select * into v_existente from public.sales where id = v_id;
  if found then
    if v_existente.company_id <> p_company then
      raise exception 'Venda inválida.' using errcode = '42501';
    end if;
    return jsonb_build_object('id', v_existente.id, 'number', v_existente.number,
      'total_cents', v_existente.total_cents, 'change_cents', 0, 'duplicate', true, 'warnings', '[]'::jsonb);
  end if;

  if v_customer is not null and not exists (
    select 1 from public.customers c where c.id = v_customer and c.company_id = p_company
  ) then
    raise exception 'Cliente não encontrado.' using errcode = '23503';
  end if;
  if v_sale_disc < 0 or v_sale_sur < 0 then
    raise exception 'Desconto e acréscimo não podem ser negativos.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_sale -> 'items') <> 'array' or jsonb_array_length(p_sale -> 'items') = 0 then
    raise exception 'Adicione pelo menos um item.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_sale -> 'items') > 300 then
    raise exception 'Venda com itens demais.' using errcode = '22023';
  end if;

  -- 1ª passada: valida itens e calcula o subtotal.
  for v_item in select * from jsonb_array_elements(p_sale -> 'items') loop
    begin
      v_qty := (v_item ->> 'quantity')::numeric;
      v_price := (v_item ->> 'unit_price_cents')::bigint;
      v_disc := coalesce((v_item ->> 'discount_cents')::bigint, 0);
      v_sur := coalesce((v_item ->> 'surcharge_cents')::bigint, 0);
    exception when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'Item da venda inválido.' using errcode = '22023';
    end;
    select * into v_prod from public.products
    where id = nullif(v_item ->> 'product_id', '')::uuid and company_id = p_company;
    if not found then
      raise exception 'Produto não encontrado.' using errcode = '23503';
    end if;
    if not v_prod.active then
      raise exception '% está inativo.', v_prod.name using errcode = '22023';
    end if;
    if v_prod.kind = 'supply' then
      raise exception '% é insumo e não pode ser vendido.', v_prod.name using errcode = '22023';
    end if;
    if exists (select 1 from public.products c where c.parent_id = v_prod.id and c.active) then
      raise exception 'Escolha a variação de % (tamanho ou cor).', v_prod.name using errcode = '22023';
    end if;
    if v_qty is null or v_qty <= 0 or v_qty > 999999 then
      raise exception 'Quantidade inválida em %.', v_prod.name using errcode = '22023';
    end if;
    if v_price is null or v_price < 0 or v_disc < 0 or v_sur < 0 then
      raise exception 'Preço, desconto ou acréscimo inválido em %.', v_prod.name using errcode = '22023';
    end if;
    v_bruto := round(v_qty * v_price)::bigint;
    if v_disc > v_bruto + v_sur then
      raise exception 'O desconto em % é maior que o valor do item.', v_prod.name using errcode = '22023';
    end if;
    v_subtotal := v_subtotal + v_bruto - v_disc + v_sur;
  end loop;

  v_total := v_subtotal - v_sale_disc + v_sale_sur;
  if v_total < 0 then
    raise exception 'O desconto é maior que o total da venda.' using errcode = '22023';
  end if;

  -- Pagamentos: valida e soma.
  if jsonb_typeof(coalesce(p_sale -> 'payments', '[]'::jsonb)) <> 'array' then
    raise exception 'Pagamentos inválidos.' using errcode = '22023';
  end if;
  for v_pay in select * from jsonb_array_elements(coalesce(p_sale -> 'payments', '[]'::jsonb)) loop
    v_method := v_pay ->> 'method';
    begin
      v_amount := (v_pay ->> 'amount_cents')::bigint;
      v_received := nullif(v_pay ->> 'received_cents', '')::bigint;
      v_due := nullif(v_pay ->> 'due_date', '')::date;
    exception when invalid_text_representation or numeric_value_out_of_range or invalid_datetime_format then
      raise exception 'Pagamento inválido.' using errcode = '22023';
    end;
    if v_method is null or v_method not in ('cash', 'pix', 'card', 'store_credit') then
      raise exception 'Forma de pagamento inválida.' using errcode = '22023';
    end if;
    if v_amount is null or v_amount <= 0 then
      raise exception 'Valor de pagamento inválido.' using errcode = '22023';
    end if;
    if v_received is not null and (v_method <> 'cash' or v_received < v_amount) then
      raise exception 'O valor recebido em dinheiro precisa cobrir o pagamento.' using errcode = '22023';
    end if;
    if v_method = 'store_credit' then
      if v_customer is null then
        raise exception 'Venda fiado precisa de cliente.' using errcode = '22023';
      end if;
      if v_due is null then
        raise exception 'Informe o vencimento do fiado.' using errcode = '22023';
      end if;
    end if;
    v_pagos := v_pagos + v_amount;
    v_troco := v_troco + coalesce(v_received - v_amount, 0);
  end loop;

  if v_pagos <> v_total then
    raise exception 'Os pagamentos (% centavos) precisam fechar o total da venda (% centavos).', v_pagos, v_total
      using errcode = '23514';
  end if;

  v_number := public.next_number(p_company, 'sale');

  insert into public.sales (id, company_id, number, customer_id, subtotal_cents, discount_cents,
                            surcharge_cents, total_cents, notes, sold_at)
  values (v_id, p_company, v_number, v_customer, v_subtotal, v_sale_disc, v_sale_sur, v_total,
          nullif(btrim(coalesce(p_sale ->> 'notes', '')), ''),
          -- Venda feita sem internet chega depois: vale a hora do aparelho, nunca no futuro.
          least(coalesce((p_sale ->> 'sold_at')::timestamptz, now()), now()));

  -- 2ª passada: itens, movimentos de estoque do produto e baixa dos insumos da ficha.
  for v_item in select * from jsonb_array_elements(p_sale -> 'items') loop
    v_pos := v_pos + 1;
    v_qty := (v_item ->> 'quantity')::numeric;
    v_price := (v_item ->> 'unit_price_cents')::bigint;
    v_disc := coalesce((v_item ->> 'discount_cents')::bigint, 0);
    v_sur := coalesce((v_item ->> 'surcharge_cents')::bigint, 0);
    select * into v_prod from public.products where id = (v_item ->> 'product_id')::uuid;
    v_linha := round(v_qty * v_price)::bigint - v_disc + v_sur;

    -- O custo guardado na venda é o da ficha técnica (se houver) no momento da venda.
    insert into public.sale_items (company_id, sale_id, product_id, position, description, quantity,
                                   unit_price_cents, discount_cents, surcharge_cents, total_cents, unit_cost_cents)
    values (p_company, v_id, v_prod.id, v_pos, v_prod.name, v_qty, v_price, v_disc, v_sur, v_linha,
            coalesce(public.recipe_cost(v_prod.id), v_prod.cost_cents));

    if v_prod.track_stock then
      insert into public.stock_movements (company_id, product_id, quantity, kind, ref_type, ref_id)
      values (p_company, v_prod.id, -v_qty, 'sale', 'sale', v_id);
    end if;

    for v_rec in
      select r.supply_id, r.quantity, s.track_stock
      from public.recipe_items r
      join public.products s on s.id = r.supply_id
      where r.product_id = v_prod.id
    loop
      v_gasto := round(v_rec.quantity * v_qty, 3);
      if v_rec.track_stock and v_gasto > 0 then
        insert into public.stock_movements (company_id, product_id, quantity, kind, ref_type, ref_id, note)
        values (p_company, v_rec.supply_id, -v_gasto, 'sale', 'sale', v_id, 'Insumo da venda #' || v_number);
      end if;
    end loop;
  end loop;

  for v_pay in select * from jsonb_array_elements(coalesce(p_sale -> 'payments', '[]'::jsonb)) loop
    insert into public.sale_payments (company_id, sale_id, method, amount_cents, received_cents, due_date, paid_at)
    values (p_company, v_id, v_pay ->> 'method', (v_pay ->> 'amount_cents')::bigint,
            nullif(v_pay ->> 'received_cents', '')::bigint, nullif(v_pay ->> 'due_date', '')::date,
            case when v_pay ->> 'method' = 'store_credit' then null else now() end);
  end loop;

  -- Saldo negativo depois da venda (do produto ou de um insumo): bloqueia (desfaz tudo) ou avisa.
  for v_falta in
    select p.id, p.name, l.quantity
    from public.stock_levels l
    join public.products p on p.id = l.product_id
    where l.product_id in (
        select m.product_id from public.stock_movements m
        where m.ref_type = 'sale' and m.ref_id = v_id and m.kind = 'sale')
      and l.quantity < 0
  loop
    if public.stock_policy(p_company) = 'block' then
      raise exception 'Sem saldo de %: faltam % no estoque.', v_falta.name, abs(v_falta.quantity)
        using errcode = '23514';
    end if;
    v_avisos := v_avisos || jsonb_build_object('product_id', v_falta.id, 'name', v_falta.name, 'quantity', v_falta.quantity);
  end loop;

  return jsonb_build_object('id', v_id, 'number', v_number, 'total_cents', v_total,
    'change_cents', v_troco, 'duplicate', false, 'warnings', v_avisos);
end;
$$;

revoke all on function
  public.check_product_variant(), public.recipe_cost(uuid), public.set_recipe(uuid, jsonb)
  from public, anon, authenticated;

grant execute on function public.set_recipe(uuid, jsonb) to authenticated;
