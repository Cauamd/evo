-- F4 T3: Meu painel do funcionário e metas. A ficha da folha (employees) se liga à pessoa que entra no sistema
-- (employees.user_id, já existente); a venda feita por ela fica no nome dela; o painel mostra vendas, meta,
-- comissão, pagamentos e as tarefas do dia.

alter table public.employees
  add column goal_cents bigint not null default 0 check (goal_cents >= 0);
-- employees tem permissão por coluna (20261209000500): a meta precisa ser liberada.
grant insert (goal_cents) on public.employees to authenticated;
grant update (goal_cents) on public.employees to authenticated;

create unique index employees_one_per_user on public.employees (company_id, user_id) where user_id is not null;

-- A pessoa ligada precisa ser funcionária da mesma empresa.
create or replace function public.employees_check_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is not null and not exists (
    select 1 from public.company_members m
    where m.company_id = new.company_id and m.user_id = new.user_id and m.role = 'staff'
  ) then
    raise exception 'Escolha uma pessoa da equipe desta empresa.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger employees_check_user before insert or update of user_id, company_id on public.employees
  for each row execute function public.employees_check_user();

-- Ficha de quem está usando (null se não tiver).
create or replace function public.my_employee_id(p_company uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select e.id from public.employees e
  where e.company_id = p_company and e.user_id = auth.uid() and e.active and public.is_member(p_company)
  limit 1;
$$;

revoke all on function public.my_employee_id(uuid) from public, anon;
grant execute on function public.my_employee_id(uuid) to authenticated;

-- Venda sem vendedor escolhido fica no nome de quem vendeu (se tiver ficha).
create or replace function public.sales_default_seller()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.seller_id is null and auth.uid() is not null then
    new.seller_id := (select e.id from public.employees e
                      where e.company_id = new.company_id and e.user_id = auth.uid() and e.active limit 1);
  end if;
  return new;
end;
$$;

create trigger sales_default_seller before insert on public.sales
  for each row execute function public.sales_default_seller();

-- ---------------------------------------------------------------------------
-- Tarefas do dia
-- ---------------------------------------------------------------------------

create table public.staff_tasks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  title text not null check (length(btrim(title)) between 2 and 120),
  done boolean not null default false,
  done_at timestamptz,
  due_on date not null default (now() at time zone 'America/Sao_Paulo')::date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index staff_tasks_company_idx on public.staff_tasks (company_id);
create index staff_tasks_employee_idx on public.staff_tasks (employee_id, due_on desc);
create trigger staff_tasks_updated_at before update on public.staff_tasks for each row execute function public.set_updated_at();

alter table public.staff_tasks enable row level security;

-- O dono vê e passa tarefas para todos; o funcionário vê, anota e marca só as dele.
create policy "staff_tasks: dono ou a pessoa le" on public.staff_tasks for select to authenticated
  using (public.has_role(company_id, 'owner') or employee_id = public.my_employee_id(company_id));
create policy "staff_tasks: dono ou a pessoa anota" on public.staff_tasks for insert to authenticated
  with check (public.can_write(company_id)
    and ((public.has_role(company_id, 'owner')
          and exists (select 1 from public.employees e where e.id = employee_id and e.company_id = staff_tasks.company_id))
         or employee_id = public.my_employee_id(company_id)));
create policy "staff_tasks: dono ou a pessoa marca" on public.staff_tasks for update to authenticated
  using (public.has_role(company_id, 'owner') or employee_id = public.my_employee_id(company_id))
  with check (public.can_write(company_id) and (public.has_role(company_id, 'owner') or employee_id = public.my_employee_id(company_id)));
create policy "staff_tasks: dono ou quem anotou apaga" on public.staff_tasks for delete to authenticated
  using (public.has_role(company_id, 'owner') or (created_by = auth.uid() and employee_id = public.my_employee_id(company_id)));

create or replace function public.staff_tasks_done_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.done_at := case when new.done then coalesce(old.done_at, now()) end;
  return new;
end;
$$;

create trigger staff_tasks_done_at before update of done on public.staff_tasks
  for each row execute function public.staff_tasks_done_at();

-- ---------------------------------------------------------------------------
-- Painel
-- ---------------------------------------------------------------------------

-- Painel de uma pessoa: o funcionário vê o dele; o dono vê o de qualquer um (p_employee).
create or replace function public.my_panel(p_company uuid, p_employee uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_emp public.employees;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_ini timestamptz;
  v_fim timestamptz;
  v_dia_ini timestamptz;
  v_hoje_qtd int;
  v_hoje_total bigint;
  v_mes_total bigint;
begin
  if auth.uid() is null or not public.is_member(p_company) then
    raise exception 'Você não faz parte desta empresa.' using errcode = '42501';
  end if;
  if p_employee is not null and p_employee is distinct from public.my_employee_id(p_company) then
    if not public.has_role(p_company, 'owner') then
      raise exception 'Só o dono vê o painel de outra pessoa.' using errcode = '42501';
    end if;
    select * into v_emp from public.employees where id = p_employee and company_id = p_company;
  else
    select * into v_emp from public.employees where id = public.my_employee_id(p_company);
  end if;
  if v_emp.id is null then
    return jsonb_build_object('employee', null);
  end if;

  v_ini := date_trunc('month', v_hoje)::timestamp at time zone 'America/Sao_Paulo';
  v_fim := (date_trunc('month', v_hoje) + interval '1 month')::timestamp at time zone 'America/Sao_Paulo';
  v_dia_ini := v_hoje::timestamp at time zone 'America/Sao_Paulo';

  select count(*)::int, coalesce(sum(total_cents), 0) into v_hoje_qtd, v_hoje_total
  from public.sales where seller_id = v_emp.id and status = 'confirmed' and sold_at >= v_dia_ini and sold_at < v_dia_ini + interval '1 day';
  select coalesce(sum(total_cents), 0) into v_mes_total
  from public.sales where seller_id = v_emp.id and status = 'confirmed' and sold_at >= v_ini and sold_at < v_fim;

  return jsonb_build_object(
    'employee', jsonb_build_object('id', v_emp.id, 'name', v_emp.name, 'commission_pct', v_emp.commission_pct,
                                   'goal_cents', v_emp.goal_cents, 'pay_day', v_emp.pay_day),
    'period', to_char(v_hoje, 'YYYY-MM'),
    'today_count', v_hoje_qtd,
    'today_cents', v_hoje_total,
    'month_cents', v_mes_total,
    'commission_cents', round(v_mes_total * v_emp.commission_pct / 100)::bigint,
    'upcoming', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'period', p.period, 'total_cents', p.total_cents, 'due_date', p.due_date) order by p.due_date)
      from public.payroll_payments p where p.employee_id = v_emp.id and p.status = 'scheduled'), '[]'::jsonb),
    'receipts', coalesce((
      select jsonb_agg(r order by r ->> 'period' desc) from (
        select jsonb_build_object('id', p.id, 'period', p.period, 'total_cents', p.total_cents, 'paid_at', p.paid_at, 'public_code', p.public_code) as r
        from public.payroll_payments p where p.employee_id = v_emp.id and p.status = 'paid'
        order by p.period desc limit 6) x), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.my_panel(uuid, uuid) from public, anon;
grant execute on function public.my_panel(uuid, uuid) to authenticated;

-- A equipe que pode ser ligada a uma ficha (só o dono).
create or replace function public.linkable_members(p_company uuid)
returns table (user_id uuid, label text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id, coalesce(nullif(u.raw_user_meta_data ->> 'name', ''), u.email::text)
  from public.company_members m join auth.users u on u.id = m.user_id
  where m.company_id = p_company and m.role = 'staff' and m.active and public.has_role(p_company, 'owner')
  order by 2;
$$;

revoke all on function public.linkable_members(uuid) from public, anon;
grant execute on function public.linkable_members(uuid) to authenticated;
