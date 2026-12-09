-- F3 T12: equipe e folha (módulo `payroll`): funcionários, pagamentos, vales e descontos, comissão por vendedor
-- e recibo público. "Marcar como pago" é manual (sem Pix automático). CPF e chave Pix só o dono lê.

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  role text check (role is null or length(role) <= 80),
  cpf text check (cpf is null or cpf ~ '^[0-9]{11}$'),
  phone text check (phone is null or length(phone) <= 30),
  pix_key text check (pix_key is null or length(pix_key) <= 120),
  pay_type text not null default 'monthly' check (pay_type in ('monthly', 'daily', 'commission')),
  amount_cents bigint not null default 0 check (amount_cents >= 0),
  commission_pct numeric(5, 2) not null default 0 check (commission_pct >= 0 and commission_pct <= 100),
  pay_day int not null default 5 check (pay_day between 1 and 31),
  active boolean not null default true,
  user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index employees_company_idx on public.employees (company_id);
create trigger employees_updated_at before update on public.employees for each row execute function public.set_updated_at();

create table public.payroll_payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete restrict,
  period text not null check (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  status text not null default 'scheduled' check (status in ('scheduled', 'paid', 'canceled')),
  base_cents bigint not null default 0 check (base_cents >= 0),
  days int check (days is null or days >= 0),
  sales_cents bigint not null default 0 check (sales_cents >= 0),
  commission_cents bigint not null default 0 check (commission_cents >= 0),
  advances_cents bigint not null default 0 check (advances_cents >= 0),
  discounts_cents bigint not null default 0 check (discounts_cents >= 0),
  total_cents bigint not null default 0 check (total_cents >= 0),
  due_date date not null,
  paid_at timestamptz,
  public_code text not null unique
    default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create unique index payroll_payments_one_per_period on public.payroll_payments (employee_id, period) where status <> 'canceled';
create index payroll_payments_company_idx on public.payroll_payments (company_id, period desc);
create trigger payroll_payments_updated_at before update on public.payroll_payments for each row execute function public.set_updated_at();

create table public.payroll_advances (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete restrict,
  kind text not null check (kind in ('advance', 'discount')),
  amount_cents bigint not null check (amount_cents > 0),
  note text check (note is null or length(note) <= 200),
  occurred_on date not null default (now() at time zone 'America/Sao_Paulo')::date,
  payment_id uuid references public.payroll_payments (id) on delete set null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index payroll_advances_company_idx on public.payroll_advances (company_id);
create index payroll_advances_employee_idx on public.payroll_advances (employee_id, occurred_on);

-- Quem vendeu (comissão).
alter table public.sales add column seller_id uuid references public.employees (id) on delete set null;
create index sales_seller_idx on public.sales (seller_id, sold_at desc) where seller_id is not null;

-- RLS: tudo da folha é do dono (CPF e Pix inclusive); a visão mascarada serve aos demais -------------
alter table public.employees enable row level security;
alter table public.payroll_payments enable row level security;
alter table public.payroll_advances enable row level security;
create policy "employees: dono le" on public.employees for select to authenticated
  using (public.has_role(company_id, 'owner') and public.module_enabled(company_id, 'payroll'));
create policy "payroll_payments: dono le" on public.payroll_payments for select to authenticated
  using (public.has_role(company_id, 'owner') and public.module_enabled(company_id, 'payroll'));
create policy "payroll_advances: dono le" on public.payroll_advances for select to authenticated
  using (public.has_role(company_id, 'owner') and public.module_enabled(company_id, 'payroll'));
create policy "employees: dono insere" on public.employees for insert to authenticated
  with check (public.has_role(company_id, 'owner') and public.module_enabled(company_id, 'payroll') and public.can_write(company_id));
create policy "employees: dono altera" on public.employees for update to authenticated
  using (public.has_role(company_id, 'owner') and public.can_write(company_id))
  with check (public.has_role(company_id, 'owner') and public.can_write(company_id));
revoke all on public.employees, public.payroll_payments, public.payroll_advances from public, anon, authenticated;
grant select on public.employees, public.payroll_payments, public.payroll_advances to authenticated;
grant insert (id, company_id, name, role, cpf, phone, pix_key, pay_type, amount_cents, commission_pct, pay_day, active, user_id) on public.employees to authenticated;
grant update (name, role, cpf, phone, pix_key, pay_type, amount_cents, commission_pct, pay_day, active, user_id) on public.employees to authenticated;

-- Visão mascarada para quem não é dono (sem CPF e sem Pix completos).
create or replace function public.employee_list(p_company uuid)
returns table (id uuid, name text, role text, phone text, pay_type text, active boolean, cpf_masked text, pix_masked text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_member(p_company) or not public.module_enabled(p_company, 'payroll') then
    raise exception 'Você não tem acesso a esta lista.' using errcode = '42501';
  end if;
  return query
  select e.id, e.name, e.role, e.phone, e.pay_type, e.active,
         case when e.cpf is null then null else substr(e.cpf, 1, 3) || '.***.***-' || substr(e.cpf, 10, 2) end,
         case when e.pix_key is null then null
              when length(e.pix_key) <= 6 then '****'
              else substr(e.pix_key, 1, 3) || '****' || right(e.pix_key, 4) end
  from public.employees e where e.company_id = p_company order by e.name;
end;
$$;

create or replace function public.payroll_guard(p_company uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono mexe na folha de pagamento.' using errcode = '42501';
  end if;
  if not public.module_enabled(p_company, 'payroll') then
    raise exception 'O módulo Equipe está desligado.' using errcode = '42501';
  end if;
  if public.module_level(p_company, 'payroll') is null then
    raise exception 'Equipe e folha fazem parte do plano Completo.' using errcode = '53400', hint = 'payroll';
  end if;
  if not public.can_write(p_company) then
    raise exception 'Você não tem permissão para fazer isso.' using errcode = '42501';
  end if;
end;
$$;

-- Quem vendeu: dono ou quem vende, só em venda da própria empresa.
create or replace function public.set_sale_seller(p_sale uuid, p_employee uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid;
begin
  select company_id into v_company from public.sales where id = p_sale;
  if v_company is null or not public.is_member(v_company) or not public.can_write(v_company) then
    raise exception 'Venda não encontrada.' using errcode = '42501';
  end if;
  if p_employee is not null and not exists (select 1 from public.employees where id = p_employee and company_id = v_company) then
    raise exception 'Funcionário não encontrado.' using errcode = '22023';
  end if;
  update public.sales set seller_id = p_employee where id = p_sale;
end;
$$;

-- Vale ou desconto (o dono lança).
create or replace function public.add_payroll_advance(p_employee uuid, p_kind text, p_amount_cents bigint, p_note text default null, p_on date default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid;
  v_id uuid;
begin
  select company_id into v_company from public.employees where id = p_employee;
  if v_company is null then
    raise exception 'Funcionário não encontrado.' using errcode = '42501';
  end if;
  perform public.payroll_guard(v_company);
  if p_kind not in ('advance', 'discount') then
    raise exception 'Tipo inválido.' using errcode = '22023';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'Informe um valor maior que zero.' using errcode = '22023';
  end if;
  insert into public.payroll_advances (company_id, employee_id, kind, amount_cents, note, occurred_on)
  values (v_company, p_employee, p_kind, p_amount_cents, left(nullif(btrim(coalesce(p_note, '')), ''), 200),
          coalesce(p_on, (now() at time zone 'America/Sao_Paulo')::date))
  returning id into v_id;
  return v_id;
end;
$$;

-- Prepara (ou refaz) o pagamento do período: base + comissão − vales − descontos, nunca negativo.
create or replace function public.prepare_payroll_payment(p_employee uuid, p_period text, p_days int default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.employees;
  v_ini timestamptz;
  v_fim timestamptz;
  v_base bigint;
  v_dias int;
  v_vendas bigint := 0;
  v_comissao bigint := 0;
  v_vales bigint := 0;
  v_desc bigint := 0;
  v_due date;
  v_ult int;
  v_ex public.payroll_payments;
  v_id uuid;
begin
  select * into e from public.employees where id = p_employee;
  if not found then
    raise exception 'Funcionário não encontrado.' using errcode = '42501';
  end if;
  perform public.payroll_guard(e.company_id);
  if p_period !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    raise exception 'Período inválido.' using errcode = '22023';
  end if;
  select * into v_ex from public.payroll_payments where employee_id = p_employee and period = p_period and status <> 'canceled';
  if found and v_ex.status = 'paid' then
    raise exception 'Este pagamento já foi feito.' using errcode = '22023';
  end if;

  v_ini := (p_period || '-01')::date::timestamp at time zone 'America/Sao_Paulo';
  v_fim := ((p_period || '-01')::date + interval '1 month')::timestamp at time zone 'America/Sao_Paulo';
  v_dias := case when e.pay_type = 'daily' then greatest(coalesce(p_days, 0), 0) end;
  v_base := case e.pay_type when 'monthly' then e.amount_cents when 'daily' then e.amount_cents * coalesce(v_dias, 0) else 0 end;
  if e.commission_pct > 0 then
    select coalesce(sum(s.total_cents), 0) into v_vendas from public.sales s
    where s.seller_id = e.id and s.status = 'confirmed' and s.sold_at >= v_ini and s.sold_at < v_fim;
    v_comissao := round(v_vendas * e.commission_pct / 100)::bigint;
  end if;
  select coalesce(sum(a.amount_cents) filter (where a.kind = 'advance'), 0), coalesce(sum(a.amount_cents) filter (where a.kind = 'discount'), 0)
    into v_vales, v_desc
  from public.payroll_advances a
  where a.employee_id = e.id and a.payment_id is null and a.occurred_on < (v_fim at time zone 'America/Sao_Paulo')::date;

  v_ult := extract(day from ((p_period || '-01')::date + interval '1 month - 1 day'))::int;
  v_due := (p_period || '-' || lpad(least(e.pay_day, v_ult)::text, 2, '0'))::date;

  if v_ex.id is not null then
    update public.payroll_payments
      set base_cents = v_base, days = v_dias, sales_cents = v_vendas, commission_cents = v_comissao,
          advances_cents = v_vales, discounts_cents = v_desc, due_date = v_due,
          total_cents = greatest(0, v_base + v_comissao - v_vales - v_desc)
    where id = v_ex.id returning id into v_id;
  else
    insert into public.payroll_payments (company_id, employee_id, period, base_cents, days, sales_cents, commission_cents,
                                         advances_cents, discounts_cents, total_cents, due_date)
    values (e.company_id, e.id, p_period, v_base, v_dias, v_vendas, v_comissao, v_vales, v_desc,
            greatest(0, v_base + v_comissao - v_vales - v_desc), v_due)
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

-- Dono marca como pago (à mão). Os vales e descontos em aberto passam a ser deste pagamento.
create or replace function public.mark_payroll_paid(p_payment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payroll_payments;
  v_fim date;
begin
  select * into p from public.payroll_payments where id = p_payment for update;
  if not found then
    raise exception 'Pagamento não encontrado.' using errcode = '42501';
  end if;
  perform public.payroll_guard(p.company_id);
  if p.status <> 'scheduled' then
    raise exception 'Este pagamento não está mais agendado.' using errcode = '22023';
  end if;
  v_fim := ((p.period || '-01')::date + interval '1 month')::date;
  update public.payroll_advances set payment_id = p.id
  where employee_id = p.employee_id and payment_id is null and occurred_on < v_fim;
  update public.payroll_payments set status = 'paid', paid_at = now() where id = p.id;
end;
$$;

create or replace function public.cancel_payroll_payment(p_payment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payroll_payments;
begin
  select * into p from public.payroll_payments where id = p_payment for update;
  if not found then
    raise exception 'Pagamento não encontrado.' using errcode = '42501';
  end if;
  perform public.payroll_guard(p.company_id);
  if p.status <> 'scheduled' then
    raise exception 'Só dá para cancelar um pagamento agendado.' using errcode = '22023';
  end if;
  update public.payroll_payments set status = 'canceled' where id = p.id;
end;
$$;

-- Recibo público (sem login): só pagamentos pagos. Marca d'água fora do plano Pro.
create or replace function public.public_payroll_receipt(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.payroll_payments;
  e public.employees;
  c public.companies;
begin
  if p_code is null or length(p_code) <> 64 then
    return null;
  end if;
  select * into p from public.payroll_payments where public_code = p_code and status = 'paid';
  if not found then
    return null;
  end if;
  select * into e from public.employees where id = p.employee_id;
  select * into c from public.companies where id = p.company_id;
  return jsonb_build_object(
    'company_name', c.name, 'company_logo_url', c.logo_url,
    'employee_name', e.name, 'employee_role', e.role, 'period', p.period, 'paid_at', p.paid_at,
    'base_cents', p.base_cents, 'days', p.days, 'sales_cents', p.sales_cents, 'commission_cents', p.commission_cents,
    'advances_cents', p.advances_cents, 'discounts_cents', p.discounts_cents, 'total_cents', p.total_cents,
    'watermark', not public.plan_allows(p.company_id, 'recibo-sem-marca'));
end;
$$;

revoke all on function public.employee_list(uuid), public.payroll_guard(uuid), public.set_sale_seller(uuid, uuid),
  public.add_payroll_advance(uuid, text, bigint, text, date), public.prepare_payroll_payment(uuid, text, int),
  public.mark_payroll_paid(uuid), public.cancel_payroll_payment(uuid), public.public_payroll_receipt(text) from public, anon, authenticated;
grant execute on function public.employee_list(uuid), public.set_sale_seller(uuid, uuid),
  public.add_payroll_advance(uuid, text, bigint, text, date), public.prepare_payroll_payment(uuid, text, int),
  public.mark_payroll_paid(uuid), public.cancel_payroll_payment(uuid) to authenticated;
grant execute on function public.public_payroll_receipt(text) to anon, authenticated;
