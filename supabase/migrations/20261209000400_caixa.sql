-- F3 T10: módulos caixa (`cash`) e equipe (`payroll`), caixa com abertura, sangria, suprimento e fechamento,
-- lançamento automático pela venda e estorno no cancelamento. Contas a pagar e pedido de compra vêm na migration seguinte.

-- Novos módulos ---------------------------------------------------------------------------------
alter table public.company_modules drop constraint company_modules_module_key_check;
alter table public.company_modules add constraint company_modules_module_key_check check (module_key in (
  'customers', 'products', 'stock', 'sales', 'customer_history',
  'purchases', 'reports', 'dashboard', 'quotes', 'funnel', 'cash', 'payroll'
));

create or replace function public.module_dependencies(p_key text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_key
    when 'stock' then array['products']
    when 'sales' then array['products']
    when 'customer_history' then array['customers', 'sales']
    when 'reports' then array['sales']
    when 'dashboard' then array['sales']
    when 'purchases' then array['products']
    when 'quotes' then array['customers', 'products']
    when 'funnel' then array['customers']
    when 'cash' then array['sales']
    else array[]::text[]
  end;
$$;

-- As três funções que validam a lista de módulos ganham os novos nomes (mesma definição, só a lista muda).
do $$
declare
  r record;
  v_def text;
begin
  for r in
    select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('create_company', 'set_company_module', 'apply_company_module')
  loop
    v_def := pg_get_functiondef(r.oid);
    if position('''quotes'', ''funnel'')' in v_def) = 0 then
      raise exception 'Lista de módulos não encontrada em %', r.oid::regprocedure;
    end if;
    execute replace(v_def, '''quotes'', ''funnel'')', '''quotes'', ''funnel'', ''cash'', ''payroll'')');
  end loop;
end $$;

-- Caixa -------------------------------------------------------------------------------------------
create table public.cash_sessions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  opened_at timestamptz not null default now(),
  opened_by uuid default auth.uid() references auth.users (id) on delete set null,
  opening_cents bigint not null default 0 check (opening_cents >= 0),
  closed_at timestamptz,
  closed_by uuid references auth.users (id) on delete set null,
  expected_cents bigint,
  counted_cents bigint check (counted_cents is null or counted_cents >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index cash_sessions_one_open on public.cash_sessions (company_id) where closed_at is null;
create index cash_sessions_company_idx on public.cash_sessions (company_id, opened_at desc);

create table public.cash_entries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  session_id uuid not null references public.cash_sessions (id) on delete cascade,
  kind text not null check (kind in ('sale', 'refund', 'withdrawal', 'deposit')),
  method text not null check (method in ('cash', 'pix', 'card')),
  amount_cents bigint not null check (amount_cents > 0),
  note text check (note is null or length(note) <= 200),
  sale_id uuid references public.sales (id) on delete set null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  constraint cash_entries_sangria_em_dinheiro check (kind in ('sale', 'refund') or method = 'cash')
);
create index cash_entries_company_idx on public.cash_entries (company_id);
create index cash_entries_session_idx on public.cash_entries (session_id, created_at);
create index cash_entries_sale_idx on public.cash_entries (sale_id) where sale_id is not null;

create trigger cash_sessions_updated_at before update on public.cash_sessions for each row execute function public.set_updated_at();

alter table public.cash_sessions enable row level security;
alter table public.cash_entries enable row level security;
create policy "cash_sessions: membros leem" on public.cash_sessions for select to authenticated
  using (public.is_member(company_id) and public.module_enabled(company_id, 'cash'));
create policy "cash_entries: membros leem" on public.cash_entries for select to authenticated
  using (public.is_member(company_id) and public.module_enabled(company_id, 'cash'));
revoke all on public.cash_sessions, public.cash_entries from public, anon, authenticated;
grant select on public.cash_sessions, public.cash_entries to authenticated;

-- Venda recebida entra sozinha no caixa aberto (fiado não é dinheiro recebido).
create or replace function public.cash_on_sale_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session uuid;
begin
  if new.method = 'store_credit' or not public.module_enabled(new.company_id, 'cash') then
    return new;
  end if;
  select id into v_session from public.cash_sessions where company_id = new.company_id and closed_at is null;
  if v_session is not null then
    insert into public.cash_entries (company_id, session_id, kind, method, amount_cents, sale_id)
    values (new.company_id, v_session, 'sale', new.method, new.amount_cents, new.sale_id);
  end if;
  return new;
end;
$$;
create trigger sale_payments_cash after insert on public.sale_payments
  for each row execute function public.cash_on_sale_payment();

-- Venda cancelada: estorno no caixa aberto, na mesma forma de pagamento (só do que entrou no caixa).
create or replace function public.cash_on_sale_cancel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session uuid;
begin
  if not (new.status = 'canceled' and old.status <> 'canceled') or not public.module_enabled(new.company_id, 'cash') then
    return new;
  end if;
  select id into v_session from public.cash_sessions where company_id = new.company_id and closed_at is null;
  if v_session is not null then
    insert into public.cash_entries (company_id, session_id, kind, method, amount_cents, sale_id, note)
    select new.company_id, v_session, 'refund', e.method, sum(e.amount_cents), new.id, 'Venda nº ' || new.number || ' cancelada'
    from public.cash_entries e
    where e.sale_id = new.id and e.kind = 'sale'
    group by e.method;
  end if;
  return new;
end;
$$;
create trigger sales_cash_cancel after update on public.sales
  for each row execute function public.cash_on_sale_cancel();
revoke all on function public.cash_on_sale_payment(), public.cash_on_sale_cancel() from public, anon, authenticated;

create or replace function public.cash_guard(p_company uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_member(p_company) then
    raise exception 'Você não faz parte desta empresa.' using errcode = '42501';
  end if;
  if not public.module_enabled(p_company, 'cash') then
    raise exception 'O módulo Caixa está desligado.' using errcode = '42501';
  end if;
  if public.module_level(p_company, 'cash') is null then
    raise exception 'O Caixa faz parte do plano Pro.' using errcode = '53400', hint = 'cash';
  end if;
  if not public.can_write(p_company) then
    raise exception 'Você não tem permissão para fazer isso.' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.open_cash_session(p_company uuid, p_opening_cents bigint default 0)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.cash_guard(p_company);
  if p_opening_cents is null or p_opening_cents < 0 then
    raise exception 'O troco inicial não pode ser negativo.' using errcode = '22023';
  end if;
  if exists (select 1 from public.cash_sessions where company_id = p_company and closed_at is null) then
    raise exception 'Já existe um caixa aberto.' using errcode = '22023';
  end if;
  insert into public.cash_sessions (company_id, opening_cents) values (p_company, p_opening_cents) returning id into v_id;
  return v_id;
end;
$$;

-- Sangria (tira dinheiro) ou suprimento (põe dinheiro). Sempre com motivo.
create or replace function public.cash_move(p_company uuid, p_kind text, p_amount_cents bigint, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session uuid;
begin
  perform public.cash_guard(p_company);
  if p_kind not in ('withdrawal', 'deposit') then
    raise exception 'Tipo de movimento inválido.' using errcode = '22023';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'Informe um valor maior que zero.' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_note, ''))) < 3 then
    raise exception 'Explique o motivo.' using errcode = '22023';
  end if;
  select id into v_session from public.cash_sessions where company_id = p_company and closed_at is null;
  if v_session is null then
    raise exception 'Abra o caixa primeiro.' using errcode = '22023';
  end if;
  insert into public.cash_entries (company_id, session_id, kind, method, amount_cents, note)
  values (p_company, v_session, p_kind, 'cash', p_amount_cents, left(btrim(p_note), 200));
end;
$$;

-- Dinheiro esperado na gaveta: abertura + dinheiro das vendas + suprimentos − sangrias − estornos em dinheiro.
create or replace function public.cash_expected(p_session uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select s.opening_cents + coalesce(sum(case
      when e.method <> 'cash' then 0
      when e.kind in ('sale', 'deposit') then e.amount_cents
      else -e.amount_cents end), 0)::bigint
  from public.cash_sessions s left join public.cash_entries e on e.session_id = s.id
  where s.id = p_session
  group by s.id;
$$;

-- Fecha o caixa. A contagem do dinheiro (esperado × contado) é do nível Avançado.
create or replace function public.close_cash_session(p_company uuid, p_counted_cents bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s public.cash_sessions;
  v_esperado bigint;
  v_contado bigint;
begin
  perform public.cash_guard(p_company);
  select * into v_s from public.cash_sessions where company_id = p_company and closed_at is null for update;
  if not found then
    raise exception 'Não há caixa aberto.' using errcode = '22023';
  end if;
  if p_counted_cents is not null and p_counted_cents < 0 then
    raise exception 'A contagem não pode ser negativa.' using errcode = '22023';
  end if;
  v_esperado := public.cash_expected(v_s.id);
  v_contado := case when public.module_level(p_company, 'cash') = 'avancado' then p_counted_cents end;
  update public.cash_sessions
    set closed_at = now(), closed_by = auth.uid(), expected_cents = v_esperado, counted_cents = v_contado
  where id = v_s.id;
  return jsonb_build_object('id', v_s.id, 'expected_cents', v_esperado, 'counted_cents', v_contado,
                            'difference_cents', case when v_contado is not null then v_contado - v_esperado end);
end;
$$;

revoke all on function public.cash_guard(uuid), public.open_cash_session(uuid, bigint), public.cash_move(uuid, text, bigint, text),
  public.cash_expected(uuid), public.close_cash_session(uuid, bigint) from public, anon, authenticated;
grant execute on function public.open_cash_session(uuid, bigint), public.cash_move(uuid, text, bigint, text),
  public.close_cash_session(uuid, bigint) to authenticated;
