-- Painel e relatórios da web: lucro por período, divisão por categoria e cliente e o detalhe item a item.
-- Só leitura. Mesmo filtro de acesso de sales_summary e purchases_summary; custo e lucro só saem para quem pode vê-los.
-- O desconto ou acréscimo dado na venda inteira é dividido entre os itens na proporção do valor, então a soma dos
-- itens é exatamente o total vendido mostrado no Dashboard e no resumo.

create or replace function public.sales_breakdown(
  p_company uuid, p_from date, p_to date,
  p_customer uuid default null, p_product uuid default null,
  p_group text default 'month', p_rows int default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_costs boolean;
  v_out jsonb;
begin
  if auth.uid() is not null and not (public.can(p_company, 'see_reports') or public.can_screen(p_company, 'dashboard')) then
    raise exception 'Seu acesso não libera esta tela. Peça ao dono.' using errcode = '42501';
  end if;
  if not public.is_member(p_company) then
    raise exception 'Empresa não encontrada.' using errcode = '42501';
  end if;
  if not public.module_enabled(p_company, 'reports') and not public.module_enabled(p_company, 'dashboard') then
    raise exception 'O módulo Relatórios está desligado.' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'Escolha um período válido.' using errcode = '22023';
  end if;
  if p_group not in ('day', 'month') then
    raise exception 'Agrupe por dia ou por mês.' using errcode = '22023';
  end if;
  -- O detalhe item a item é do relatório, não do Dashboard.
  if coalesce(p_rows, 0) > 0 and auth.uid() is not null and not public.can(p_company, 'see_reports') then
    raise exception 'Seu acesso não libera esta tela. Peça ao dono.' using errcode = '42501';
  end if;
  v_costs := public.can(p_company, 'see_costs');

  with vendas as materialized (
    select s.id, s.number, s.customer_id, s.sold_at, s.total_cents,
           (s.sold_at at time zone 'America/Sao_Paulo')::date as dia
    from public.sales s
    where s.company_id = p_company and s.status = 'confirmed'
      and s.sold_at >= p_from::timestamp at time zone 'America/Sao_Paulo'
      and s.sold_at < (p_to + 1)::timestamp at time zone 'America/Sao_Paulo'
      and (p_customer is null or s.customer_id = p_customer)
  ),
  -- Parte acumulada menos a anterior: nenhum centavo se perde no arredondamento.
  rateio as (
    select i.id, i.sale_id, i.position, i.product_id, i.description, i.quantity, i.unit_price_cents,
           round(i.quantity * i.unit_cost_cents)::bigint as custo,
           v.number, v.customer_id, v.sold_at, v.dia, v.total_cents as venda,
           sum(i.total_cents) over (partition by i.sale_id order by i.position, i.id) as acumulado,
           i.total_cents as bruto,
           sum(i.total_cents) over (partition by i.sale_id) as soma
    from public.sale_items i join vendas v on v.id = i.sale_id
  ),
  itens as materialized (
    select r.*,
           case when r.soma = 0 then 0
                else round(r.venda::numeric * r.acumulado / r.soma) - round(r.venda::numeric * (r.acumulado - r.bruto) / r.soma)
           end::bigint as total,
           p.name as produto, p.unit, coalesce(c.name, 'Sem categoria') as categoria
    from rateio r
    join public.products p on p.id = r.product_id
    left join public.categories c on c.id = p.category_id
    where p_product is null or r.product_id = p_product or p.parent_id = p_product
  )
  select jsonb_build_object(
    'from', p_from, 'to', p_to, 'group', p_group,
    'total_cents', coalesce((select sum(total) from itens), 0)::bigint,
    'cost_cents', case when v_costs then coalesce((select sum(custo) from itens), 0)::bigint end,
    'count', (select count(distinct sale_id) from itens),
    'quantity', coalesce((select sum(quantity) from itens), 0),
    'items_count', (select count(*) from itens),
    'by_period', coalesce((
      select jsonb_agg(jsonb_build_object('period', to_char(b.p, 'YYYY-MM-DD'), 'total_cents', b.total,
               'cost_cents', case when v_costs then b.custo end) order by b.p)
      from (select case when p_group = 'month' then date_trunc('month', dia)::date else dia end as p,
                   sum(total)::bigint as total, sum(custo)::bigint as custo
            from itens group by 1) b), '[]'::jsonb),
    'top_products', coalesce((
      select jsonb_agg(jsonb_build_object('product_id', b.product_id, 'name', b.produto, 'quantity', b.qty, 'total_cents', b.total,
               'cost_cents', case when v_costs then b.custo end) order by b.qty desc, b.produto)
      from (select product_id, produto, sum(quantity) as qty, sum(total)::bigint as total, sum(custo)::bigint as custo
            from itens group by 1, 2 order by 3 desc, 2 limit 10) b), '[]'::jsonb),
    'by_category', coalesce((
      select jsonb_agg(jsonb_build_object('name', b.categoria, 'total_cents', b.total) order by b.total desc, b.categoria)
      from (select categoria, sum(total)::bigint as total from itens group by 1) b), '[]'::jsonb),
    'by_customer', coalesce((
      select jsonb_agg(jsonb_build_object('customer_id', b.customer_id, 'name', b.name, 'total_cents', b.total) order by b.total desc, b.name)
      from (select i.customer_id, coalesce(c.name, 'Sem cliente') as name, sum(i.total)::bigint as total
            from itens i left join public.customers c on c.id = i.customer_id
            group by 1, 2 order by 3 desc, 2 limit 50) b), '[]'::jsonb),
    'items', case when coalesce(p_rows, 0) <= 0 then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('id', b.id, 'sale_id', b.sale_id, 'number', b.number, 'sold_at', b.sold_at,
               'customer_name', b.cliente, 'product_name', b.description, 'unit', b.unit, 'quantity', b.quantity,
               'unit_price_cents', b.unit_price_cents, 'total_cents', b.total,
               'cost_cents', case when v_costs then b.custo end) order by b.sold_at desc, b.number desc, b.position)
      from (select i.*, c.name as cliente from itens i left join public.customers c on c.id = i.customer_id
            order by i.sold_at desc, i.number desc, i.position limit least(p_rows, 5000)) b), '[]'::jsonb) end
  ) into v_out;
  return v_out;
end;
$$;
revoke execute on function public.sales_breakdown(uuid, date, date, uuid, uuid, text, int) from public, anon;
grant execute on function public.sales_breakdown(uuid, date, date, uuid, uuid, text, int) to authenticated;

-- Compras com filtros (fornecedor, situação e forma de pagamento) e o detalhe por compra.
create or replace function public.purchases_breakdown(
  p_company uuid, p_from date, p_to date,
  p_supplier uuid default null, p_paid boolean default null, p_method text default null,
  p_group text default 'month', p_rows int default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_out jsonb;
begin
  if auth.uid() is not null and not public.can(p_company, 'see_reports') then
    raise exception 'Seu acesso não libera esta tela. Peça ao dono.' using errcode = '42501';
  end if;
  if not public.is_member(p_company) then
    raise exception 'Empresa não encontrada.' using errcode = '42501';
  end if;
  if not public.can_purchase(p_company) then
    raise exception 'Você não tem acesso às compras desta empresa.' using errcode = '42501';
  end if;
  if not public.module_enabled(p_company, 'reports') then
    raise exception 'O módulo Relatórios está desligado.' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'Escolha um período válido.' using errcode = '22023';
  end if;
  if p_group not in ('day', 'month') then
    raise exception 'Agrupe por dia ou por mês.' using errcode = '22023';
  end if;

  with compras as materialized (
    select p.id, p.number, p.purchased_at, p.due_date, p.paid_at, p.payment_method, p.installments, p.total_cents,
           p.supplier_id, coalesce(s.name, 'Sem fornecedor') as fornecedor
    from public.purchases p
    left join public.suppliers s on s.id = p.supplier_id
    where p.company_id = p_company and p.status = 'open' and p.purchased_at between p_from and p_to
      and (p_supplier is null or p.supplier_id = p_supplier)
      and (p_paid is null or (p.paid_at is not null) = p_paid)
      and (p_method is null or p.payment_method = p_method)
  )
  select jsonb_build_object(
    'from', p_from, 'to', p_to, 'group', p_group,
    'total_cents', coalesce((select sum(total_cents) from compras), 0)::bigint,
    'paid_cents', coalesce((select sum(total_cents) from compras where paid_at is not null), 0)::bigint,
    'count', (select count(*) from compras),
    'by_period', coalesce((
      select jsonb_agg(jsonb_build_object('period', to_char(b.p, 'YYYY-MM-DD'), 'total_cents', b.total) order by b.p)
      from (select case when p_group = 'month' then date_trunc('month', purchased_at)::date else purchased_at end as p,
                   sum(total_cents)::bigint as total from compras group by 1) b), '[]'::jsonb),
    'by_supplier', coalesce((
      select jsonb_agg(jsonb_build_object('supplier_id', b.supplier_id, 'name', b.fornecedor, 'total_cents', b.total) order by b.total desc, b.fornecedor)
      from (select supplier_id, fornecedor, sum(total_cents)::bigint as total from compras group by 1, 2) b), '[]'::jsonb),
    'by_method', coalesce((
      select jsonb_agg(jsonb_build_object('method', b.payment_method, 'total_cents', b.total) order by b.total desc)
      from (select payment_method, sum(total_cents)::bigint as total from compras group by 1) b), '[]'::jsonb),
    'rows', case when coalesce(p_rows, 0) <= 0 then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('id', b.id, 'number', b.number, 'purchased_at', b.purchased_at, 'due_date', b.due_date,
               'paid', b.paid_at is not null, 'method', b.payment_method, 'installments', b.installments,
               'supplier_name', b.fornecedor, 'total_cents', b.total_cents,
               'items', (select coalesce(jsonb_agg(jsonb_build_object('description', i.description, 'quantity', i.quantity) order by i.position), '[]'::jsonb)
                         from public.purchase_items i where i.purchase_id = b.id)) order by b.purchased_at desc, b.number desc)
      from (select * from compras order by purchased_at desc, number desc limit least(p_rows, 2000)) b), '[]'::jsonb) end
  ) into v_out;
  return v_out;
end;
$$;
revoke execute on function public.purchases_breakdown(uuid, date, date, uuid, boolean, text, text, int) from public, anon;
grant execute on function public.purchases_breakdown(uuid, date, date, uuid, boolean, text, text, int) to authenticated;
