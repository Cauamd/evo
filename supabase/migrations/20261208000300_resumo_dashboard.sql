-- F2 T4: Resumo de vendas e de compras e métricas do Dashboard. Todos os números saem daqui,
-- então Resumo, Dashboard e relatórios nunca divergem. Datas pelo fuso de São Paulo.

-- Vendas do período (dia no fuso de São Paulo); base comum de todos os números.
create or replace function public.sales_in_period(p_company uuid, p_from date, p_to date)
returns table (id uuid, total_cents bigint, status text, dia date)
language sql
stable
set search_path = ''
as $$
  select s.id, s.total_cents, s.status, (s.sold_at at time zone 'America/Sao_Paulo')::date
  from public.sales s
  where s.company_id = p_company
    and (s.sold_at at time zone 'America/Sao_Paulo')::date between p_from and p_to;
$$;
revoke execute on function public.sales_in_period(uuid, date, date) from public, anon, authenticated;

-- Vendas por período --------------------------------------------------------
-- p_group: 'day' ou 'month'. Vendas canceladas ficam fora do faturamento e entram só na contagem.
create or replace function public.sales_summary(p_company uuid, p_from date, p_to date, p_group text default 'day')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_costs boolean;
  v_total bigint;
  v_count int;
  v_canceled int;
  v_avista bigint;
  v_fiado_recebido bigint;
  v_fiado_aberto bigint;
  v_cost bigint;
  v_by_method jsonb;
  v_by_period jsonb;
  v_top jsonb;
begin
  if not public.is_member(p_company) then
    raise exception 'Empresa não encontrada.' using errcode = '42501';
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
  v_costs := public.can(p_company, 'see_costs');

  select coalesce(sum(total_cents) filter (where status = 'confirmed'), 0),
         count(*) filter (where status = 'confirmed'),
         count(*) filter (where status = 'canceled')
    into v_total, v_count, v_canceled
  from public.sales_in_period(p_company, p_from, p_to);

  select coalesce(sum(pay.amount_cents) filter (where pay.method <> 'store_credit'), 0),
         coalesce(sum(pay.amount_cents) filter (where pay.method = 'store_credit'), 0)
           - coalesce(sum(r.recebido) filter (where pay.method = 'store_credit'), 0)
    into v_avista, v_fiado_aberto
  from public.sale_payments pay
  join public.sales_in_period(p_company, p_from, p_to) s on s.id = pay.sale_id and s.status = 'confirmed'
  left join lateral (
    select sum(rp.amount_cents) as recebido from public.receivable_payments rp where rp.sale_payment_id = pay.id
  ) r on true;

  -- Fiado recebido dentro do período (de qualquer venda confirmada da empresa).
  select coalesce(sum(rp.amount_cents), 0) into v_fiado_recebido
  from public.receivable_payments rp
  join public.sale_payments pay on pay.id = rp.sale_payment_id
  join public.sales s on s.id = pay.sale_id and s.status = 'confirmed'
  where rp.company_id = p_company
    and (rp.paid_at at time zone 'America/Sao_Paulo')::date between p_from and p_to;

  select coalesce(jsonb_agg(jsonb_build_object('method', m.method, 'amount_cents', m.total) order by m.total desc), '[]'::jsonb)
    into v_by_method
  from (
    select pay.method, sum(pay.amount_cents)::bigint as total
    from public.sale_payments pay
    join public.sales_in_period(p_company, p_from, p_to) s on s.id = pay.sale_id and s.status = 'confirmed'
    group by pay.method
  ) m;

  select coalesce(jsonb_agg(jsonb_build_object('period', to_char(b.p, 'YYYY-MM-DD'), 'total_cents', b.total, 'count', b.n) order by b.p), '[]'::jsonb)
    into v_by_period
  from (
    select case when p_group = 'month' then date_trunc('month', dia)::date else dia end as p,
           sum(total_cents)::bigint as total, count(*)::int as n
    from public.sales_in_period(p_company, p_from, p_to) where status = 'confirmed'
    group by 1
  ) b;

  select coalesce(jsonb_agg(jsonb_build_object('product_id', t.product_id, 'name', t.name, 'quantity', t.qty, 'total_cents', t.total) order by t.qty desc, t.name), '[]'::jsonb)
    into v_top
  from (
    select i.product_id, p.name, sum(i.quantity) as qty, sum(i.total_cents)::bigint as total
    from public.sale_items i
    join public.sales_in_period(p_company, p_from, p_to) s on s.id = i.sale_id and s.status = 'confirmed'
    join public.products p on p.id = i.product_id
    group by i.product_id, p.name
    order by sum(i.quantity) desc, p.name
    limit 10
  ) t;

  if v_costs then
    select coalesce(sum(round(i.quantity * i.unit_cost_cents)), 0)::bigint into v_cost
    from public.sale_items i
    join public.sales_in_period(p_company, p_from, p_to) s on s.id = i.sale_id and s.status = 'confirmed';
  end if;

  return jsonb_build_object(
    'from', p_from, 'to', p_to, 'group', p_group,
    'total_cents', v_total,
    'count', v_count,
    'canceled_count', v_canceled,
    'average_cents', case when v_count > 0 then round(v_total::numeric / v_count)::bigint else 0 end,
    'received_cents', v_avista + v_fiado_recebido,
    'upfront_cents', v_avista,
    'fiado_received_cents', v_fiado_recebido,
    'fiado_open_cents', v_fiado_aberto,
    'cost_cents', case when v_costs then v_cost end,
    'profit_cents', case when v_costs then v_total - v_cost end,
    'by_method', v_by_method,
    'by_period', v_by_period,
    'top_products', v_top
  );
end;
$$;

-- Compras por período ---------------------------------------------------------
create or replace function public.purchases_summary(p_company uuid, p_from date, p_to date, p_group text default 'day')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_total bigint;
  v_count int;
  v_canceled int;
  v_paid bigint;
  v_open bigint;
  v_by_supplier jsonb;
  v_by_period jsonb;
begin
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

  select coalesce(sum(total_cents) filter (where status = 'open'), 0),
         count(*) filter (where status = 'open'),
         count(*) filter (where status = 'canceled'),
         coalesce(sum(total_cents) filter (where status = 'open' and paid_at is not null), 0),
         coalesce(sum(total_cents) filter (where status = 'open' and paid_at is null), 0)
    into v_total, v_count, v_canceled, v_paid, v_open
  from public.purchases
  where company_id = p_company and purchased_at between p_from and p_to;

  select coalesce(jsonb_agg(jsonb_build_object('supplier_id', x.supplier_id, 'name', x.name, 'total_cents', x.total, 'count', x.n) order by x.total desc, x.name), '[]'::jsonb)
    into v_by_supplier
  from (
    select p.supplier_id, coalesce(s.name, 'Sem fornecedor') as name, sum(p.total_cents)::bigint as total, count(*)::int as n
    from public.purchases p
    left join public.suppliers s on s.id = p.supplier_id
    where p.company_id = p_company and p.status = 'open' and p.purchased_at between p_from and p_to
    group by p.supplier_id, s.name
  ) x;

  select coalesce(jsonb_agg(jsonb_build_object('period', to_char(b.p, 'YYYY-MM-DD'), 'total_cents', b.total, 'count', b.n) order by b.p), '[]'::jsonb)
    into v_by_period
  from (
    select case when p_group = 'month' then date_trunc('month', purchased_at)::date else purchased_at end as p,
           sum(total_cents)::bigint as total, count(*)::int as n
    from public.purchases
    where company_id = p_company and status = 'open' and purchased_at between p_from and p_to
    group by 1
  ) b;

  return jsonb_build_object(
    'from', p_from, 'to', p_to, 'group', p_group,
    'total_cents', v_total,
    'count', v_count,
    'canceled_count', v_canceled,
    'paid_cents', v_paid,
    'open_cents', v_open,
    'by_supplier', v_by_supplier,
    'by_period', v_by_period
  );
end;
$$;

-- Dashboard -------------------------------------------------------------------
-- p_year/p_month (1 a 12) escolhem o mês em destaque. Usa sales_summary para o faturamento,
-- então o total do card é exatamente o do Resumo.
create or replace function public.dashboard_metrics(p_company uuid, p_year int, p_month int)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_costs boolean;
  v_from date;
  v_to date;
  v_prev_from date;
  v_prev_to date;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_mes jsonb;
  v_ano jsonb;
  v_prev jsonb;
  v_meses jsonb;
  v_baixo int;
  v_a_pagar bigint;
  v_a_receber bigint;
  v_clientes int;
  v_stock boolean;
begin
  if not public.is_member(p_company) then
    raise exception 'Empresa não encontrada.' using errcode = '42501';
  end if;
  if not public.module_enabled(p_company, 'dashboard') then
    raise exception 'O módulo Dashboard está desligado.' using errcode = '42501';
  end if;
  if p_year not between 2000 and 2100 or p_month not between 1 and 12 then
    raise exception 'Escolha um mês válido.' using errcode = '22023';
  end if;
  v_costs := public.can(p_company, 'see_costs');
  v_from := make_date(p_year, p_month, 1);
  v_to := (v_from + interval '1 month - 1 day')::date;
  -- Mês em andamento compara com o mesmo trecho do mês anterior (1 até hoje).
  v_prev_from := (v_from - interval '1 month')::date;
  v_prev_to := case when v_hoje between v_from and v_to
                    then least(v_prev_from + (v_hoje - v_from), (v_from - 1))
                    else v_from - 1 end;

  v_mes := public.sales_summary(p_company, v_from, v_to, 'day');
  v_prev := public.sales_summary(p_company, v_prev_from, v_prev_to, 'day');
  v_ano := public.sales_summary(p_company, make_date(p_year, 1, 1), make_date(p_year, 12, 31), 'month');

  select coalesce(jsonb_agg(coalesce((
    select (b ->> 'total_cents')::bigint from jsonb_array_elements(v_ano -> 'by_period') b
    where (b ->> 'period')::date = make_date(p_year, m, 1)
  ), 0) order by m), '[]'::jsonb)
    into v_meses
  from generate_series(1, 12) m;

  v_stock := public.module_enabled(p_company, 'stock');
  if v_stock then
    select count(*)::int into v_baixo
    from public.products p
    left join public.stock_levels l on l.product_id = p.id
    where p.company_id = p_company and p.active and p.track_stock and p.min_stock > 0
      and coalesce(l.quantity, 0) <= p.min_stock;
  end if;

  if public.module_enabled(p_company, 'purchases') and public.can_purchase(p_company) then
    select coalesce(sum(total_cents), 0) into v_a_pagar
    from public.purchases where company_id = p_company and status = 'open' and paid_at is null;
  end if;

  select coalesce(sum(pay.amount_cents - coalesce(r.recebido, 0)), 0) into v_a_receber
  from public.sale_payments pay
  join public.sales s on s.id = pay.sale_id and s.status = 'confirmed'
  left join lateral (select sum(rp.amount_cents) as recebido from public.receivable_payments rp where rp.sale_payment_id = pay.id) r on true
  where pay.company_id = p_company and pay.method = 'store_credit' and pay.paid_at is null;

  if public.module_enabled(p_company, 'customers') then
    select count(*)::int into v_clientes from public.customers where company_id = p_company and active;
  end if;

  return jsonb_build_object(
    'year', p_year, 'month', p_month,
    'month_total_cents', v_mes -> 'total_cents',
    'month_count', v_mes -> 'count',
    'month_profit_cents', case when v_costs then v_mes -> 'profit_cents' end,
    'month_by_day', v_mes -> 'by_period',
    'prev_total_cents', v_prev -> 'total_cents',
    'year_total_cents', v_ano -> 'total_cents',
    'year_profit_cents', case when v_costs then v_ano -> 'profit_cents' end,
    'year_by_month', v_meses,
    'top_products', v_ano -> 'top_products',
    'low_stock_count', v_baixo,
    'payable_cents', v_a_pagar,
    'receivable_cents', v_a_receber,
    'customers_count', v_clientes
  );
end;
$$;

grant execute on function public.sales_summary(uuid, date, date, text) to authenticated;
grant execute on function public.purchases_summary(uuid, date, date, text) to authenticated;
grant execute on function public.dashboard_metrics(uuid, int, int) to authenticated;
revoke execute on function public.sales_summary(uuid, date, date, text) from public, anon;
revoke execute on function public.purchases_summary(uuid, date, date, text) from public, anon;
revoke execute on function public.dashboard_metrics(uuid, int, int) from public, anon;
