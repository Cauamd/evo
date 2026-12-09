-- Evo, Fase 1 (T4 e T5): vendas, itens, pagamentos, numeração por empresa, create_sale e cancel_sale
-- atômicas, custos (só para quem pode ver) e indicadores por cliente.
--
-- Regras do PDF:
-- 1. create_sale grava venda, itens, pagamentos e movimentos numa transação só.
-- 2. Item de produto com track_stock gera movimento negativo; serviço não movimenta.
-- 3. cancel_sale exige motivo, muda o status e gera estorno. A venda nunca é apagada.
-- 4. Venda sem saldo: settings.stock_policy 'warn' (padrão, avisa) ou 'block'.
-- 5. Soma dos pagamentos = total. Pagamento misto pode.
-- 12. Número sequencial por empresa, sem buraco (contador travado na transação).

create table public.company_counters (
  company_id uuid not null references public.companies (id) on delete cascade,
  key text not null check (key in ('sale', 'purchase', 'quote')),
  value bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  primary key (company_id, key)
);

-- Próximo número da empresa. Trava a linha até o fim da transação: se a venda falhar, o número volta.
create or replace function public.next_number(p_company uuid, p_key text)
returns bigint
language sql
security definer
set search_path = ''
as $$
  insert into public.company_counters (company_id, key, value)
  values (p_company, p_key, 1)
  on conflict (company_id, key) do update
    set value = public.company_counters.value + 1, updated_at = now()
  returning value;
$$;

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  number bigint not null,
  customer_id uuid references public.customers (id) on delete restrict,
  status text not null default 'confirmed' check (status in ('confirmed', 'canceled')),
  subtotal_cents bigint not null check (subtotal_cents >= 0),
  discount_cents bigint not null default 0 check (discount_cents >= 0),
  surcharge_cents bigint not null default 0 check (surcharge_cents >= 0),
  total_cents bigint not null check (total_cents >= 0),
  notes text check (notes is null or length(notes) <= 500),
  sold_at timestamptz not null default now(),
  cancel_reason text,
  canceled_at timestamptz,
  canceled_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  unique (company_id, number),
  constraint sales_cancelada_com_motivo check (
    status <> 'canceled' or (cancel_reason is not null and canceled_at is not null)
  )
);

create index sales_company_idx on public.sales (company_id, sold_at desc);
create index sales_customer_idx on public.sales (customer_id, sold_at desc) where customer_id is not null;

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  sale_id uuid not null references public.sales (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  position int not null default 0,
  description text not null,
  quantity numeric(14, 3) not null check (quantity > 0),
  unit_price_cents bigint not null check (unit_price_cents >= 0),
  discount_cents bigint not null default 0 check (discount_cents >= 0),
  surcharge_cents bigint not null default 0 check (surcharge_cents >= 0),
  total_cents bigint not null check (total_cents >= 0),
  unit_cost_cents bigint not null default 0 check (unit_cost_cents >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);

create index sale_items_company_idx on public.sale_items (company_id);
create index sale_items_sale_idx on public.sale_items (sale_id);
create index sale_items_product_idx on public.sale_items (product_id);

create table public.sale_payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  sale_id uuid not null references public.sales (id) on delete cascade,
  method text not null check (method in ('cash', 'pix', 'card', 'store_credit')),
  amount_cents bigint not null check (amount_cents > 0),
  received_cents bigint check (received_cents is null or received_cents >= amount_cents),
  due_date date,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  constraint sale_payments_troco_so_no_dinheiro check (method = 'cash' or received_cents is null),
  constraint sale_payments_fiado_com_vencimento check (method <> 'store_credit' or due_date is not null)
);

create index sale_payments_company_idx on public.sale_payments (company_id);
create index sale_payments_sale_idx on public.sale_payments (sale_id);
create index sale_payments_fiado_idx on public.sale_payments (company_id, due_date)
  where method = 'store_credit' and paid_at is null;

create trigger company_counters_updated_at before update on public.company_counters
  for each row execute function public.set_updated_at();
create trigger sales_updated_at before update on public.sales
  for each row execute function public.set_updated_at();
create trigger sale_items_updated_at before update on public.sale_items
  for each row execute function public.set_updated_at();
create trigger sale_payments_updated_at before update on public.sale_payments
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- create_sale
-- ---------------------------------------------------------------------------
-- p_sale (jsonb):
-- {
--   "id": "uuid gerado no cliente (opcional, chave de idempotência)",
--   "customer_id": "uuid ou null",
--   "discount_cents": 0, "surcharge_cents": 0, "notes": "texto",
--   "items": [{"product_id": "...", "quantity": 1, "unit_price_cents": 1000,
--              "discount_cents": 0, "surcharge_cents": 0}],
--   "payments": [{"method": "cash|pix|card|store_credit", "amount_cents": 1000,
--                 "received_cents": 2000, "due_date": "2027-01-10"}]
-- }
-- Devolve {id, number, total_cents, change_cents, duplicate, warnings: [{product_id, name, quantity}]}.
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
                            surcharge_cents, total_cents, notes)
  values (v_id, p_company, v_number, v_customer, v_subtotal, v_sale_disc, v_sale_sur, v_total,
          nullif(btrim(coalesce(p_sale ->> 'notes', '')), ''));

  -- 2ª passada: itens e movimentos de estoque.
  for v_item in select * from jsonb_array_elements(p_sale -> 'items') loop
    v_pos := v_pos + 1;
    v_qty := (v_item ->> 'quantity')::numeric;
    v_price := (v_item ->> 'unit_price_cents')::bigint;
    v_disc := coalesce((v_item ->> 'discount_cents')::bigint, 0);
    v_sur := coalesce((v_item ->> 'surcharge_cents')::bigint, 0);
    select * into v_prod from public.products where id = (v_item ->> 'product_id')::uuid;
    v_linha := round(v_qty * v_price)::bigint - v_disc + v_sur;

    insert into public.sale_items (company_id, sale_id, product_id, position, description, quantity,
                                   unit_price_cents, discount_cents, surcharge_cents, total_cents, unit_cost_cents)
    values (p_company, v_id, v_prod.id, v_pos, v_prod.name, v_qty, v_price, v_disc, v_sur, v_linha, v_prod.cost_cents);

    if v_prod.track_stock then
      insert into public.stock_movements (company_id, product_id, quantity, kind, ref_type, ref_id)
      values (p_company, v_prod.id, -v_qty, 'sale', 'sale', v_id);
    end if;
  end loop;

  for v_pay in select * from jsonb_array_elements(coalesce(p_sale -> 'payments', '[]'::jsonb)) loop
    insert into public.sale_payments (company_id, sale_id, method, amount_cents, received_cents, due_date, paid_at)
    values (p_company, v_id, v_pay ->> 'method', (v_pay ->> 'amount_cents')::bigint,
            nullif(v_pay ->> 'received_cents', '')::bigint, nullif(v_pay ->> 'due_date', '')::date,
            case when v_pay ->> 'method' = 'store_credit' then null else now() end);
  end loop;

  -- Saldo negativo depois da venda: bloqueia (desfaz tudo) ou avisa, conforme a empresa.
  for v_falta in
    select p.id, p.name, l.quantity
    from public.stock_levels l
    join public.products p on p.id = l.product_id
    where l.product_id in (select distinct si.product_id from public.sale_items si where si.sale_id = v_id)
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

-- ---------------------------------------------------------------------------
-- cancel_sale
-- ---------------------------------------------------------------------------
create or replace function public.cancel_sale(p_sale uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sale public.sales;
begin
  select * into v_sale from public.sales where id = p_sale for update;
  if not found or not public.is_member(v_sale.company_id) then
    raise exception 'Venda não encontrada.' using errcode = '42501';
  end if;
  if not public.module_enabled(v_sale.company_id, 'sales') then
    raise exception 'O módulo Vendas está desligado.' using errcode = '42501';
  end if;
  if not public.can_write(v_sale.company_id) or not public.can(v_sale.company_id, 'cancel_sales') then
    raise exception 'Só o dono pode cancelar vendas, ou quem ele liberou.' using errcode = '42501';
  end if;
  if v_sale.status = 'canceled' then
    raise exception 'Esta venda já foi cancelada.' using errcode = '23514';
  end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Escreva o motivo do cancelamento.' using errcode = '22023';
  end if;

  -- Estorno: devolve ao estoque o que a venda tirou (somando por produto).
  insert into public.stock_movements (company_id, product_id, quantity, kind, ref_type, ref_id)
  select v_sale.company_id, m.product_id, -sum(m.quantity), 'reversal', 'sale', v_sale.id
  from public.stock_movements m
  where m.ref_type = 'sale' and m.ref_id = v_sale.id and m.company_id = v_sale.company_id
  group by m.product_id
  having sum(m.quantity) <> 0;

  update public.sales
  set status = 'canceled', cancel_reason = btrim(p_reason), canceled_at = now(), canceled_by = auth.uid()
  where id = v_sale.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Custos e indicadores
-- ---------------------------------------------------------------------------

-- Custo total de cada venda (para o lucro): só para quem pode ver custo.
create or replace function public.sale_costs(p_company uuid, p_sales uuid[])
returns table (sale_id uuid, cost_cents bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select si.sale_id, sum(round(si.quantity * si.unit_cost_cents))::bigint
  from public.sale_items si
  where si.company_id = p_company
    and si.sale_id = any (p_sales)
    and public.can(p_company, 'see_costs')
    and public.module_enabled(p_company, 'sales')
  group by si.sale_id;
$$;

-- Indicadores por cliente: nº de compras, total gasto, ticket médio e última compra (vendas confirmadas).
create or replace function public.customer_stats(p_company uuid, p_customer uuid default null)
returns table (customer_id uuid, purchases int, total_cents bigint, avg_ticket_cents bigint, last_purchase_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select s.customer_id, count(*)::int, sum(s.total_cents)::bigint,
         round(avg(s.total_cents))::bigint, max(s.sold_at)
  from public.sales s
  where s.company_id = p_company
    and s.status = 'confirmed'
    and s.customer_id is not null
    and (p_customer is null or s.customer_id = p_customer)
    and public.module_enabled(p_company, 'customer_history')
  group by s.customer_id;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.company_counters enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.sale_payments enable row level security;

-- company_counters: sem política (só as funções security definer mexem).

create policy "sales: membros leem com Vendas ligado" on public.sales
  for select to authenticated using (public.module_enabled(company_id, 'sales'));
create policy "sale_items: membros leem com Vendas ligado" on public.sale_items
  for select to authenticated using (public.module_enabled(company_id, 'sales'));
create policy "sale_payments: membros leem com Vendas ligado" on public.sale_payments
  for select to authenticated using (public.module_enabled(company_id, 'sales'));

revoke all on public.company_counters, public.sales, public.sale_items, public.sale_payments
  from public, anon, authenticated;

grant select on public.sales, public.sale_payments to authenticated;
-- sale_items: custo fora da leitura direta (lucro só por sale_costs()).
grant select (id, company_id, sale_id, product_id, position, description, quantity, unit_price_cents,
              discount_cents, surcharge_cents, total_cents, created_at, updated_at, created_by)
  on public.sale_items to authenticated;

revoke all on function
  public.next_number(uuid, text), public.create_sale(uuid, jsonb), public.cancel_sale(uuid, text),
  public.sale_costs(uuid, uuid[]), public.customer_stats(uuid, uuid)
  from public, anon, authenticated;

grant execute on function
  public.create_sale(uuid, jsonb), public.cancel_sale(uuid, text),
  public.sale_costs(uuid, uuid[]), public.customer_stats(uuid, uuid)
  to authenticated;
