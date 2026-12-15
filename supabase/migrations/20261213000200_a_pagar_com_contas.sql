-- P2 (plano de correções do teste do app): "A pagar" do Dashboard = compras em aberto + contas lançadas.
-- A tela Contas a pagar (web e app) passou a listar as compras ainda não pagas junto com as contas; o card do
-- Dashboard e do Início soma as duas coisas para mostrar o mesmo número. Só o dono com o plano Completo vê as
-- contas lançadas (mesma regra da RLS de payables); quem só pode comprar continua vendo só as compras.
-- Corpo igual ao de 20261208000300_resumo_dashboard.sql, exceto o bloco do "A pagar".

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
  -- P2: as contas lançadas à mão (dono, plano Completo) entram no mesmo "A pagar" da tela Contas a pagar.
  if public.has_role(p_company, 'owner') and public.plan_allows(p_company, 'contas-pagar') then
    v_a_pagar := coalesce(v_a_pagar, 0) + (
      select coalesce(sum(amount_cents), 0) from public.payables where company_id = p_company and paid_at is null
    );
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
