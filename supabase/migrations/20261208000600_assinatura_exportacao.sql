-- F2 T7: assinatura (teste grátis de 14 dias, pago com 7 dias de tolerância), modo só leitura
-- e exportação dos dados pelo dono. Valor e vencimento são combinados à mão: não há cobrança automática.

create table public.subscriptions (
  company_id uuid primary key references public.companies (id) on delete cascade,
  status text not null default 'trial' check (status in ('trial', 'active', 'canceled')),
  trial_ends_at date,
  paid_until date,
  price_cents bigint check (price_cents is null or price_cents >= 0),
  notes text check (notes is null or length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

alter table public.subscriptions enable row level security;
create policy "subscriptions: membros leem" on public.subscriptions
  for select to authenticated using (public.is_member(company_id));
-- Gravar só por admin_set_subscription (equipe do Evo).
revoke all on public.subscriptions from public, anon, authenticated;
grant select on public.subscriptions to authenticated;

-- Empresa nova começa com 14 dias de teste.
create or replace function public.subscriptions_start_trial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.subscriptions (company_id, status, trial_ends_at)
  values (new.id, 'trial', (now() at time zone 'America/Sao_Paulo')::date + 14)
  on conflict (company_id) do nothing;
  return new;
end;
$$;
create trigger subscriptions_start_trial after insert on public.companies
  for each row execute function public.subscriptions_start_trial();
revoke all on function public.subscriptions_start_trial() from public, anon, authenticated;

-- Empresas que já existem ganham 14 dias a partir de hoje.
insert into public.subscriptions (company_id, status, trial_ends_at)
select c.id, 'trial', (now() at time zone 'America/Sao_Paulo')::date + 14
from public.companies c
on conflict (company_id) do nothing;

-- Situação: trial | trial_expired | active | grace | overdue | canceled
create or replace function public.subscription_state(p_company uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when s.company_id is null then 'active'
    when s.status = 'canceled' then 'canceled'
    when s.status = 'trial' then case when (now() at time zone 'America/Sao_Paulo')::date <= coalesce(s.trial_ends_at, '-infinity') then 'trial' else 'trial_expired' end
    when s.paid_until is null then 'active'
    when (now() at time zone 'America/Sao_Paulo')::date <= s.paid_until then 'active'
    when (now() at time zone 'America/Sao_Paulo')::date <= s.paid_until + 7 then 'grace'
    else 'overdue'
  end
  from (select 1) x
  left join public.subscriptions s on s.company_id = p_company;
$$;

-- Escrever dados: membro, com teste em dia, assinatura em dia ou nos 7 dias de tolerância.
create or replace function public.can_write(p_company uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_member(p_company)
    and public.subscription_state(p_company) in ('trial', 'active', 'grace');
$$;

-- Para a faixa de aviso nas telas. O valor combinado só o dono vê.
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
    'trial_ends_at', s.trial_ends_at,
    'paid_until', s.paid_until,
    'grace_ends_at', case when s.status = 'active' and s.paid_until is not null then s.paid_until + 7 end,
    'days_left', case when v_fim is not null then v_fim - v_hoje end,
    'price_cents', case when public.has_role(p_company, 'owner') then s.price_cents end,
    'writable', v_state in ('trial', 'active', 'grace')
  );
end;
$$;

-- Equipe do Evo ajusta a assinatura de uma empresa (renovar, combinar valor, cancelar).
alter table public.admin_access_logs drop constraint admin_access_logs_action_check;
alter table public.admin_access_logs add constraint admin_access_logs_action_check
  check (action in ('list_companies', 'view_company', 'set_module', 'set_subscription'));

create or replace function public.admin_set_subscription(
  p_company uuid,
  p_status text,
  p_trial_ends_at date default null,
  p_paid_until date default null,
  p_price_cents bigint default null,
  p_notes text default null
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
  insert into public.subscriptions (company_id, status, trial_ends_at, paid_until, price_cents, notes)
  values (p_company, p_status, p_trial_ends_at, p_paid_until, p_price_cents, nullif(btrim(p_notes), ''))
  on conflict (company_id) do update
    set status = excluded.status, trial_ends_at = excluded.trial_ends_at, paid_until = excluded.paid_until,
        price_cents = excluded.price_cents, notes = excluded.notes;
  perform public.log_admin_access(p_company, 'set_subscription',
    jsonb_build_object('status', p_status, 'trial_ends_at', p_trial_ends_at, 'paid_until', p_paid_until, 'price_cents', p_price_cents));
end;
$$;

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
    'paid_until', s.paid_until, 'price_cents', s.price_cents, 'notes', s.notes);
end;
$$;

-- Exportação (dono, sempre liberada, mesmo no modo só leitura) ----------------------
-- Devolve { columns: [...], rows: [[...]] } para virar planilha.
create or replace function public.export_company_data(p_company uuid, p_what text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cols jsonb;
  v_rows jsonb;
begin
  if not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono exporta os dados da empresa.' using errcode = '42501';
  end if;

  if p_what = 'customers' then
    v_cols := '["Nome","Telefone","E-mail","CPF/CNPJ","Tags","Cidade","Aniversário","Etapa","Ativo","Cadastrado em"]';
    select coalesce(jsonb_agg(jsonb_build_array(c.name, c.phone, c.email, c.document, array_to_string(c.tags, ', '),
             c.address ->> 'city', c.birthday, c.stage, c.active, c.created_at) order by c.name), '[]')
      into v_rows from public.customers c where c.company_id = p_company;

  elsif p_what = 'products' then
    v_cols := '["Nome","Tipo","Código","Categoria","Unidade","Preço (centavos)","Custo (centavos)","Estoque","Mínimo","Ativo"]';
    select coalesce(jsonb_agg(jsonb_build_array(p.name, p.kind, p.sku, g.name, p.unit, p.price_cents,
             coalesce(pc.cost_cents, p.cost_cents), l.quantity, p.min_stock, p.active) order by p.name), '[]')
      into v_rows
    from public.products p
    left join public.categories g on g.id = p.category_id
    left join public.stock_levels l on l.product_id = p.id
    left join public.product_costs(p_company) pc on pc.product_id = p.id
    where p.company_id = p_company;

  elsif p_what = 'sales' then
    v_cols := '["Número","Data","Cliente","Situação","Total (centavos)","Formas de pagamento","Itens"]';
    select coalesce(jsonb_agg(jsonb_build_array(s.number, s.sold_at, c.name, s.status, s.total_cents,
             (select string_agg(distinct pay.method, ' + ') from public.sale_payments pay where pay.sale_id = s.id),
             (select string_agg(i.description || ' x' || i.quantity, '; ' order by i.position) from public.sale_items i where i.sale_id = s.id))
           order by s.number), '[]')
      into v_rows
    from public.sales s left join public.customers c on c.id = s.customer_id
    where s.company_id = p_company;

  elsif p_what = 'purchases' then
    v_cols := '["Número","Data","Fornecedor","Situação","Total (centavos)","Pago em","Recebido em"]';
    select coalesce(jsonb_agg(jsonb_build_array(pu.number, pu.purchased_at, f.name, pu.status, pu.total_cents, pu.paid_at, pu.received_at)
           order by pu.number), '[]')
      into v_rows
    from public.purchases pu left join public.suppliers f on f.id = pu.supplier_id
    where pu.company_id = p_company;

  else
    raise exception 'Escolha o que exportar: clientes, produtos, vendas ou compras.' using errcode = '22023';
  end if;

  return jsonb_build_object('columns', v_cols, 'rows', v_rows);
end;
$$;

grant execute on function public.my_subscription(uuid) to authenticated;
grant execute on function public.admin_set_subscription(uuid, text, date, date, bigint, text) to authenticated;
grant execute on function public.admin_subscription(uuid) to authenticated;
grant execute on function public.export_company_data(uuid, text) to authenticated;
revoke execute on function public.my_subscription(uuid), public.admin_set_subscription(uuid, text, date, date, bigint, text),
  public.admin_subscription(uuid), public.export_company_data(uuid, text) from public, anon;
