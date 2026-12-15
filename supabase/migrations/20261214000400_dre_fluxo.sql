-- F4 T5: DRE e fluxo de caixa (Deluxe, recurso 'dre-fluxo', só o dono).
-- Despesas são o que se repete (aluguel, internet, salário fixo fora da folha); contas a pagar (payables) continuam
-- sendo contas avulsas com vencimento. As duas entram no fluxo, cada uma uma vez.

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  -- Sem unidade = da empresa toda.
  unit_id uuid references public.units (id) on delete set null,
  description text not null check (length(btrim(description)) between 2 and 120),
  category text not null check (length(btrim(category)) between 2 and 40),
  kind text not null default 'fixed' check (kind in ('fixed', 'variable')),
  recurrence text not null default 'monthly' check (recurrence in ('none', 'weekly', 'monthly')),
  amount_cents bigint not null check (amount_cents > 0),
  starts_on date not null,
  ends_on date check (ends_on is null or ends_on >= starts_on),
  -- Só vale para despesa sem recorrência: já foi paga? (as recorrentes contam como pagas quando a data passa)
  paid boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index expenses_company_idx on public.expenses (company_id);
create index expenses_unit_idx on public.expenses (unit_id);
create trigger expenses_updated_at before update on public.expenses for each row execute function public.set_updated_at();
create trigger expenses_fill_unit before insert or update of unit_id on public.expenses for each row execute function public.fill_unit();

-- fill_unit preenche a unidade em uso; despesa sem unidade escolhida é da empresa toda.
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
  if new.unit_id is null and tg_table_name not in ('employees', 'expenses') then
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

alter table public.expenses enable row level security;
create policy "expenses: dono le" on public.expenses for select to authenticated
  using (public.has_role(company_id, 'owner'));
create policy "expenses: dono lanca" on public.expenses for insert to authenticated
  with check (public.has_role(company_id, 'owner') and public.can_write(company_id) and public.plan_allows(company_id, 'dre-fluxo'));
create policy "expenses: dono edita" on public.expenses for update to authenticated
  using (public.has_role(company_id, 'owner'))
  with check (public.has_role(company_id, 'owner') and public.can_write(company_id) and public.plan_allows(company_id, 'dre-fluxo'));
create policy "expenses: dono apaga" on public.expenses for delete to authenticated
  using (public.has_role(company_id, 'owner') and public.can_write(company_id));
grant select, insert, update, delete on public.expenses to authenticated;

-- Datas em que a despesa acontece dentro do período (recorrência expandida). Mensal no dia 31 cai no último dia
-- dos meses mais curtos, sem "andar" (sempre conta a partir da data inicial).
create or replace function public.expense_occurrences(p_starts date, p_ends date, p_recurrence text, p_from date, p_to date)
returns setof date
language sql
immutable
set search_path = ''
as $$
  select d from (
    select p_starts as d where p_recurrence = 'none'
    union all
    select g::date from generate_series(p_starts::timestamp, least(p_to, coalesce(p_ends, p_to))::timestamp, interval '7 days') g
    where p_recurrence = 'weekly'
    union all
    select (p_starts + make_interval(months => n))::date
    from generate_series(0, greatest(0, (extract(year from p_to)::int - extract(year from p_starts)::int) * 12
                                        + extract(month from p_to)::int - extract(month from p_starts)::int)) n
    where p_recurrence = 'monthly'
  ) x
  where d between p_from and p_to and d >= p_starts and (p_ends is null or d <= p_ends);
$$;

-- Saldo inicial do fluxo (settings.finance.opening_balance_cents).
create or replace function public.set_opening_balance(p_company uuid, p_cents bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_role(p_company, 'owner') or not public.can_write(p_company) then
    raise exception 'Só o dono ajusta o saldo inicial.' using errcode = '42501';
  end if;
  update public.companies
  set settings = jsonb_set(coalesce(settings, '{}'::jsonb), '{finance}',
                           coalesce(settings -> 'finance', '{}'::jsonb) || jsonb_build_object('opening_balance_cents', coalesce(p_cents, 0)))
  where id = p_company;
end;
$$;
revoke all on function public.set_opening_balance(uuid, bigint) from public, anon;
grant execute on function public.set_opening_balance(uuid, bigint) to authenticated;

create or replace function public.finance_guard(p_company uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono vê o DRE e o fluxo de caixa.' using errcode = '42501';
  end if;
  if not public.plan_allows(p_company, 'dre-fluxo') then
    raise exception 'O DRE e o fluxo de caixa fazem parte do plano Deluxe.' using errcode = '53400', hint = 'dre-fluxo';
  end if;
end;
$$;
revoke all on function public.finance_guard(uuid) from public, anon, authenticated;

-- DRE do período (datas no fuso de São Paulo). p_unit filtra vendas, despesas e equipe da unidade.
create or replace function public.finance_dre(p_company uuid, p_from date, p_to date, p_unit uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ini timestamptz := p_from::timestamp at time zone 'America/Sao_Paulo';
  v_fim timestamptz := (p_to + 1)::timestamp at time zone 'America/Sao_Paulo';
  v_bruta bigint;
  v_liquida bigint;
  v_cmv bigint;
  v_qtd int;
  v_despesas jsonb;
begin
  perform public.finance_guard(p_company);
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'Escolha um período de até 1 ano.' using errcode = '22023';
  end if;

  select count(*)::int, coalesce(sum(s.total_cents), 0) into v_qtd, v_liquida
  from public.sales s
  where s.company_id = p_company and s.status = 'confirmed' and s.sold_at >= v_ini and s.sold_at < v_fim
    and (p_unit is null or s.unit_id = p_unit);
  select coalesce(sum(round(i.quantity * i.unit_price_cents)), 0)::bigint, coalesce(sum(round(i.quantity * i.unit_cost_cents)), 0)::bigint
  into v_bruta, v_cmv
  from public.sale_items i join public.sales s on s.id = i.sale_id
  where s.company_id = p_company and s.status = 'confirmed' and s.sold_at >= v_ini and s.sold_at < v_fim
    and (p_unit is null or s.unit_id = p_unit);

  select coalesce(jsonb_agg(jsonb_build_object('category', categoria, 'amount_cents', total) order by total desc), '[]'::jsonb)
  into v_despesas
  from (
    select categoria, sum(valor)::bigint as total from (
      select e.category as categoria, e.amount_cents as valor
      from public.expenses e
      cross join lateral public.expense_occurrences(e.starts_on, e.ends_on, e.recurrence, p_from, p_to) d
      where e.company_id = p_company and e.active and (p_unit is null or e.unit_id = p_unit)
      union all
      select 'Equipe', p.total_cents
      from public.payroll_payments p join public.employees em on em.id = p.employee_id
      where p.company_id = p_company and p.status = 'paid'
        and p.paid_at >= v_ini and p.paid_at < v_fim and (p_unit is null or em.unit_id = p_unit)
      union all
      select 'Contas a pagar', c.amount_cents
      from public.payables c
      where c.company_id = p_company and p_unit is null and c.due_on between p_from and p_to
    ) linhas
    group by categoria
  ) cats;

  return jsonb_build_object(
    'sales_count', v_qtd,
    'gross_cents', greatest(v_bruta, v_liquida),
    'net_cents', v_liquida,
    'cogs_cents', v_cmv,
    'expenses', v_despesas
  );
end;
$$;
revoke all on function public.finance_dre(uuid, date, date, uuid) from public, anon;
grant execute on function public.finance_dre(uuid, date, date, uuid) to authenticated;

-- Eventos do fluxo de caixa no período: o que entrou e saiu (realizado) e o que deve entrar e sair (projetado,
-- de hoje em diante; o que venceu e não foi pago aparece hoje). O saldo dia a dia é montado em @evo/core (cashFlowDays).
create or replace function public.cash_flow(p_company uuid, p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_ini timestamptz := p_from::timestamp at time zone 'America/Sao_Paulo';
  v_fim timestamptz := (p_to + 1)::timestamp at time zone 'America/Sao_Paulo';
  v_eventos jsonb;
begin
  perform public.finance_guard(p_company);
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'Escolha um período de até 1 ano.' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('date', dia, 'amount_cents', valor, 'label', rotulo, 'projected', projetado)
                            order by dia, projetado, rotulo), '[]'::jsonb)
  into v_eventos
  from (
    -- Vendas recebidas na hora (sem o fiado), por dia.
    select (s.sold_at at time zone 'America/Sao_Paulo')::date as dia, sum(sp.amount_cents)::bigint as valor, 'Vendas' as rotulo, false as projetado
    from public.sale_payments sp join public.sales s on s.id = sp.sale_id
    where sp.company_id = p_company and s.status = 'confirmed' and sp.method <> 'store_credit'
      and s.sold_at >= v_ini and s.sold_at < v_fim
    group by 1
    union all
    -- Fiado recebido.
    select (r.paid_at at time zone 'America/Sao_Paulo')::date, sum(r.amount_cents)::bigint, 'Fiado recebido', false
    from public.receivable_payments r
    where r.company_id = p_company and r.paid_at >= v_ini and r.paid_at < v_fim
    group by 1
    union all
    -- Fiado em aberto (o que falta), no vencimento.
    select greatest(sp.due_date, v_hoje), (sp.amount_cents - coalesce((select sum(r.amount_cents) from public.receivable_payments r where r.sale_payment_id = sp.id), 0))::bigint,
           'A receber (fiado)', true
    from public.sale_payments sp join public.sales s on s.id = sp.sale_id
    where sp.company_id = p_company and s.status = 'confirmed' and sp.method = 'store_credit' and sp.paid_at is null
    union all
    -- Compras.
    select case when pu.paid_at is not null then (pu.paid_at at time zone 'America/Sao_Paulo')::date
                else greatest(coalesce(pu.due_date, pu.purchased_at), v_hoje) end,
           -pu.total_cents, case when pu.paid_at is not null then 'Compra nº ' || pu.number else 'Compra nº ' || pu.number || ' a pagar' end,
           pu.paid_at is null
    from public.purchases pu
    where pu.company_id = p_company and pu.status <> 'canceled' and pu.total_cents > 0
    union all
    -- Contas a pagar.
    select case when c.paid_at is not null then (c.paid_at at time zone 'America/Sao_Paulo')::date else greatest(c.due_on, v_hoje) end,
           -c.amount_cents, c.description, c.paid_at is null
    from public.payables c
    where c.company_id = p_company
    union all
    -- Despesas (recorrentes contam como pagas quando a data passa; a avulsa, quando marcada como paga).
    select case when e.recurrence = 'none' and not e.paid then greatest(d, v_hoje) else d end,
           -e.amount_cents, e.description,
           case when e.recurrence = 'none' then not e.paid else d >= v_hoje end
    from public.expenses e
    cross join lateral public.expense_occurrences(e.starts_on, e.ends_on, e.recurrence, least(p_from, e.starts_on), p_to) d
    where e.company_id = p_company and e.active
    union all
    -- Equipe: pagamentos feitos e agendados; vales dados.
    select case when p.status = 'paid' then (p.paid_at at time zone 'America/Sao_Paulo')::date else greatest(p.due_date, v_hoje) end,
           -p.total_cents, 'Pagamento da equipe', p.status <> 'paid'
    from public.payroll_payments p
    where p.company_id = p_company and p.status in ('paid', 'scheduled') and p.total_cents > 0
    union all
    select a.occurred_on, -a.amount_cents, 'Vale da equipe', false
    from public.payroll_advances a
    where a.company_id = p_company and a.kind = 'advance'
  ) ev
  where dia between p_from and p_to and valor <> 0;

  return jsonb_build_object(
    'opening_cents', coalesce((select (c.settings -> 'finance' ->> 'opening_balance_cents')::bigint from public.companies c where c.id = p_company), 0),
    'today', v_hoje,
    'events', v_eventos
  );
end;
$$;
revoke all on function public.cash_flow(uuid, date, date) from public, anon;
grant execute on function public.cash_flow(uuid, date, date) to authenticated;
