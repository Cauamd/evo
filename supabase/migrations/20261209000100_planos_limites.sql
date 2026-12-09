-- F3 T1: planos (essencial, pro, completo, deluxe), recursos por plano mínimo, limites do Essencial.
-- Substitui em parte a ADR 0017: o fim do teste não bloqueia mais a escrita, só aplica os limites do Essencial.

alter table public.subscriptions
  add column plan text not null default 'essencial' check (plan in ('essencial', 'pro', 'completo', 'deluxe')),
  add column billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'yearly')),
  add column requested_plan text check (requested_plan is null or requested_plan in ('pro', 'completo', 'deluxe')),
  add column requested_cycle text check (requested_cycle is null or requested_cycle in ('monthly', 'yearly')),
  add column requested_at timestamptz;

-- Quem já tinha assinatura paga combinada mantém tudo liberado.
update public.subscriptions set plan = 'deluxe' where status = 'active';

-- Catálogo (leitura para qualquer logado; escrita só por migration) ----------------------------
create table public.plan_features (
  feature text primary key,
  min_plan text not null check (min_plan in ('essencial', 'pro', 'completo', 'deluxe'))
);
create table public.plan_limits (
  plan text primary key check (plan in ('essencial', 'pro', 'completo', 'deluxe')),
  products int check (products is null or products >= 0),
  customers int check (customers is null or customers >= 0),
  sales_month int check (sales_month is null or sales_month >= 0),
  users int check (users is null or users >= 0)
);
create table public.plan_module_levels (
  plan text not null check (plan in ('essencial', 'pro', 'completo', 'deluxe')),
  module_key text not null,
  level text not null check (level in ('basico', 'intermediario', 'avancado')),
  primary key (plan, module_key)
);
alter table public.plan_features enable row level security;
alter table public.plan_limits enable row level security;
alter table public.plan_module_levels enable row level security;
create policy "plan_features: logado le" on public.plan_features for select to authenticated using (true);
create policy "plan_limits: logado le" on public.plan_limits for select to authenticated using (true);
create policy "plan_module_levels: logado le" on public.plan_module_levels for select to authenticated using (true);
revoke all on public.plan_features, public.plan_limits, public.plan_module_levels from public, anon, authenticated;
grant select on public.plan_features, public.plan_limits, public.plan_module_levels to authenticated;

insert into public.plan_limits (plan, products, customers, sales_month, users) values
  ('essencial', 20, 10, 15, 1),
  ('pro', null, null, null, 1),
  ('completo', null, null, null, 3),
  ('deluxe', null, null, null, null);

insert into public.plan_features (feature, min_plan) values
  ('sem-limites', 'pro'), ('dashboard-completo', 'pro'), ('backup-nuvem', 'pro'), ('exportar-excel', 'pro'),
  ('recibo-sem-marca', 'pro'), ('suporte-email', 'pro'),
  ('orcamento-link', 'completo'), ('contas-pagar', 'completo'), ('equipe-basica', 'completo'), ('perfis-acesso', 'completo'),
  ('landing-basica', 'completo'), ('exportar-pdf', 'completo'), ('suporte-whatsapp', 'completo'),
  ('cobranca', 'deluxe'), ('conciliacao', 'deluxe'), ('pagamento-equipe-pix', 'deluxe'), ('dre-fluxo', 'deluxe'),
  ('usuarios-ilimitados', 'deluxe'), ('filiais', 'deluxe'), ('marca-propria', 'deluxe'), ('lembretes-whatsapp', 'deluxe'),
  ('backup-diario', 'deluxe'), ('landing-dominio', 'deluxe'), ('implantacao', 'deluxe'), ('suporte-prioritario', 'deluxe');

insert into public.plan_module_levels (plan, module_key, level)
select 'essencial', m, 'basico' from unnest(array['dashboard', 'customers', 'products', 'sales']) m;
insert into public.plan_module_levels (plan, module_key, level)
select 'pro', m, 'basico' from unnest(array['dashboard', 'customers', 'products', 'sales', 'funnel', 'purchases', 'stock', 'cash', 'reports']) m;
insert into public.plan_module_levels (plan, module_key, level)
select 'completo', m, case when m in ('sales', 'purchases') then 'intermediario' else 'basico' end
from unnest(array['dashboard', 'customers', 'products', 'sales', 'funnel', 'purchases', 'stock', 'cash', 'payroll', 'reports']) m;
insert into public.plan_module_levels (plan, module_key, level)
select 'deluxe', m, 'avancado'
from unnest(array['dashboard', 'customers', 'products', 'sales', 'funnel', 'purchases', 'stock', 'cash', 'payroll', 'reports']) m;

-- Plano efetivo --------------------------------------------------------------------------------
-- Teste em dia = deluxe. Assinatura paga em dia (ou nos 7 dias de tolerância) = plano contratado.
-- Teste vencido, atraso e cancelamento caem no Essencial.
create or replace function public.current_plan(p_company uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case public.subscription_state(p_company)
    when 'trial' then 'deluxe'
    when 'active' then coalesce(s.plan, 'essencial')
    when 'grace' then coalesce(s.plan, 'essencial')
    else 'essencial'
  end
  from (select 1) x
  left join public.subscriptions s on s.company_id = p_company;
$$;

create or replace function public.plan_rank(p_plan text)
returns int
language sql
immutable
set search_path = ''
as $$
  select case p_plan when 'essencial' then 1 when 'pro' then 2 when 'completo' then 3 when 'deluxe' then 4 else 0 end;
$$;

create or replace function public.plan_allows(p_company uuid, p_feature text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.plan_rank(public.current_plan(p_company)) >= public.plan_rank(f.min_plan), false)
  from (select 1) x
  left join public.plan_features f on f.feature = p_feature;
$$;

-- Nível do módulo no plano atual: basico | intermediario | avancado | null (fora do plano).
create or replace function public.module_level(p_company uuid, p_module text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select l.level from public.plan_module_levels l
  where l.plan = public.current_plan(p_company) and l.module_key = p_module;
$$;

-- Escrever: qualquer membro. O fim do teste só aplica os limites do Essencial (triggers abaixo).
create or replace function public.can_write(p_company uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_member(p_company);
$$;

-- Limites ---------------------------------------------------------------------------------------
-- Erro 53400 com a dica do tipo (products, customers, sales, users) para a tela abrir o modal de limite.
create or replace function public.plan_limit(p_company uuid, p_kind text)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'products' then l.products when 'customers' then l.customers
    when 'sales' then l.sales_month when 'users' then l.users end
  from public.plan_limits l where l.plan = public.current_plan(p_company);
$$;

create or replace function public.enforce_plan_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text := tg_argv[0];
  v_limit int;
  v_used bigint;
  v_inicio timestamptz;
begin
  v_limit := public.plan_limit(new.company_id, v_kind);
  if v_limit is null then
    return new;
  end if;
  if v_kind = 'products' then
    select count(*) into v_used from public.products where company_id = new.company_id and active;
  elsif v_kind = 'customers' then
    select count(*) into v_used from public.customers where company_id = new.company_id and active;
  elsif v_kind = 'sales' then
    v_inicio := date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
    select count(*) into v_used from public.sales
    where company_id = new.company_id and status <> 'canceled' and sold_at >= v_inicio;
  elsif v_kind = 'users' then
    select (select count(*) from public.company_members where company_id = new.company_id)
         + (select count(*) from public.company_invites
            where company_id = new.company_id and accepted_at is null and expires_at > now()) into v_used;
  end if;
  if v_used >= v_limit then
    raise exception 'Limite do plano atingido (% de %). Faça upgrade para continuar.', v_used, v_limit
      using errcode = '53400', hint = v_kind;
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_plan_limit() from public, anon, authenticated;

create trigger products_plan_limit before insert on public.products
  for each row execute function public.enforce_plan_limit('products');
create trigger customers_plan_limit before insert on public.customers
  for each row execute function public.enforce_plan_limit('customers');
create trigger sales_plan_limit before insert on public.sales
  for each row execute function public.enforce_plan_limit('sales');
create trigger company_invites_plan_limit before insert on public.company_invites
  for each row execute function public.enforce_plan_limit('users');

revoke all on function public.current_plan(uuid), public.plan_allows(uuid, text), public.module_level(uuid, text),
  public.plan_limit(uuid, text), public.plan_rank(text) from public, anon;
grant execute on function public.current_plan(uuid), public.plan_allows(uuid, text), public.module_level(uuid, text),
  public.plan_limit(uuid, text), public.plan_rank(text) to authenticated;

-- Pedido de plano pelo dono: fica aguardando confirmação do admin ---------------------------
create or replace function public.request_plan(p_company uuid, p_plan text, p_cycle text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono pede mudança de plano.' using errcode = '42501';
  end if;
  if p_plan not in ('pro', 'completo', 'deluxe') or p_cycle not in ('monthly', 'yearly') then
    raise exception 'Plano inválido.' using errcode = '22023';
  end if;
  update public.subscriptions
    set requested_plan = p_plan, requested_cycle = p_cycle, requested_at = now()
  where company_id = p_company;
end;
$$;
revoke all on function public.request_plan(uuid, text, text) from public, anon;
grant execute on function public.request_plan(uuid, text, text) to authenticated;

-- my_subscription ganha plano, ciclo e pedido pendente.
create or replace function public.my_subscription(p_company uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.subscriptions;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_state text;
  v_fim date;
begin
  if not public.is_member(p_company) then
    raise exception 'Empresa não encontrada.' using errcode = '42501';
  end if;
  select * into s from public.subscriptions where company_id = p_company;
  v_state := public.subscription_state(p_company);
  v_fim := case when s.status = 'trial' then s.trial_ends_at else s.paid_until end;
  return jsonb_build_object(
    'state', v_state,
    'status', s.status,
    'plan', public.current_plan(p_company),
    'contracted_plan', s.plan,
    'billing_cycle', s.billing_cycle,
    'requested_plan', s.requested_plan,
    'requested_cycle', s.requested_cycle,
    'trial_ends_at', s.trial_ends_at,
    'paid_until', s.paid_until,
    'grace_ends_at', case when s.status = 'active' and s.paid_until is not null then s.paid_until + 7 end,
    'days_left', case when v_fim is not null then v_fim - v_hoje end,
    'price_cents', case when public.has_role(p_company, 'owner') then s.price_cents end,
    'writable', true
  );
end;
$$;

-- Admin define plano e ciclo; o pedido pendente some quando o plano pedido é confirmado.
drop function public.admin_set_subscription(uuid, text, date, date, bigint, text);
create or replace function public.admin_set_subscription(
  p_company uuid,
  p_status text,
  p_trial_ends_at date default null,
  p_paid_until date default null,
  p_price_cents bigint default null,
  p_notes text default null,
  p_plan text default null,
  p_cycle text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_evo_admin();
  if not exists (select 1 from public.companies where id = p_company) then
    raise exception 'Empresa não encontrada.' using errcode = 'P0002';
  end if;
  if p_status not in ('trial', 'active', 'canceled') then
    raise exception 'Situação inválida.' using errcode = '22023';
  end if;
  if p_status = 'trial' and p_trial_ends_at is null then
    raise exception 'Informe até quando vai o teste.' using errcode = '22023';
  end if;
  if p_price_cents is not null and p_price_cents < 0 then
    raise exception 'O valor não pode ser negativo.' using errcode = '22023';
  end if;
  if p_plan is not null and p_plan not in ('essencial', 'pro', 'completo', 'deluxe') then
    raise exception 'Plano inválido.' using errcode = '22023';
  end if;
  if p_cycle is not null and p_cycle not in ('monthly', 'yearly') then
    raise exception 'Ciclo inválido.' using errcode = '22023';
  end if;
  insert into public.subscriptions (company_id, status, trial_ends_at, paid_until, price_cents, notes, plan, billing_cycle)
  values (p_company, p_status, p_trial_ends_at, p_paid_until, p_price_cents, nullif(btrim(p_notes), ''),
          coalesce(p_plan, 'essencial'), coalesce(p_cycle, 'monthly'))
  on conflict (company_id) do update
    set status = excluded.status, trial_ends_at = excluded.trial_ends_at, paid_until = excluded.paid_until,
        price_cents = excluded.price_cents, notes = excluded.notes,
        plan = coalesce(p_plan, public.subscriptions.plan),
        billing_cycle = coalesce(p_cycle, public.subscriptions.billing_cycle),
        requested_plan = case when p_plan is not null and p_plan = public.subscriptions.requested_plan then null
                              else public.subscriptions.requested_plan end,
        requested_cycle = case when p_plan is not null and p_plan = public.subscriptions.requested_plan then null
                               else public.subscriptions.requested_cycle end,
        requested_at = case when p_plan is not null and p_plan = public.subscriptions.requested_plan then null
                            else public.subscriptions.requested_at end;
  perform public.log_admin_access(p_company, 'set_subscription',
    jsonb_build_object('status', p_status, 'plan', p_plan, 'cycle', p_cycle, 'trial_ends_at', p_trial_ends_at,
                       'paid_until', p_paid_until, 'price_cents', p_price_cents));
end;
$$;
revoke all on function public.admin_set_subscription(uuid, text, date, date, bigint, text, text, text) from public, anon;
grant execute on function public.admin_set_subscription(uuid, text, date, date, bigint, text, text, text) to authenticated;

create or replace function public.admin_subscription(p_company uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.subscriptions;
begin
  perform public.require_evo_admin();
  select * into s from public.subscriptions where company_id = p_company;
  if not found then
    raise exception 'Empresa não encontrada.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('state', public.subscription_state(p_company), 'status', s.status, 'trial_ends_at', s.trial_ends_at,
    'paid_until', s.paid_until, 'price_cents', s.price_cents, 'notes', s.notes, 'plan', s.plan, 'billing_cycle', s.billing_cycle,
    'requested_plan', s.requested_plan, 'requested_cycle', s.requested_cycle);
end;
$$;
