-- F3 T10: contas a pagar (recurso do plano Completo). Só o dono vê e mexe; leitura por RLS, escrita por RPC.

create table public.payables (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  description text not null check (length(btrim(description)) between 2 and 120),
  supplier text check (supplier is null or length(supplier) <= 120),
  amount_cents bigint not null check (amount_cents > 0),
  due_on date not null,
  paid_at timestamptz,
  paid_by uuid references auth.users (id) on delete set null,
  note text check (note is null or length(note) <= 300),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index payables_company_due_idx on public.payables (company_id, due_on);

alter table public.payables enable row level security;
create policy "payables: dono le" on public.payables for select to authenticated
  using (public.has_role(company_id, 'owner') and public.plan_allows(company_id, 'contas-pagar'));
revoke all on public.payables from public, anon, authenticated;
grant select on public.payables to authenticated;

create or replace function public.payables_guard(p_company uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono pode mexer nas contas a pagar.' using errcode = '42501';
  end if;
  if not public.plan_allows(p_company, 'contas-pagar') then
    raise exception 'Contas a pagar fazem parte do plano Completo.' using errcode = '53400', hint = 'payables';
  end if;
end;
$$;
revoke all on function public.payables_guard(uuid) from public, anon, authenticated;

create or replace function public.add_payable(p_company uuid, p_description text, p_supplier text, p_amount_cents bigint, p_due_on date, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.payables_guard(p_company);
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'Informe um valor maior que zero.' using errcode = '22023';
  end if;
  if p_due_on is null then
    raise exception 'Informe o vencimento.' using errcode = '22023';
  end if;
  insert into public.payables (company_id, description, supplier, amount_cents, due_on, note)
  values (p_company, btrim(p_description), nullif(btrim(coalesce(p_supplier, '')), ''), p_amount_cents, p_due_on, nullif(btrim(coalesce(p_note, '')), ''))
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.mark_payable_paid(p_id uuid, p_paid boolean default true)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid;
begin
  select company_id into v_company from public.payables where id = p_id;
  if v_company is null then
    raise exception 'Conta não encontrada.' using errcode = '22023';
  end if;
  perform public.payables_guard(v_company);
  update public.payables
  set paid_at = case when p_paid then now() else null end,
      paid_by = case when p_paid then auth.uid() else null end
  where id = p_id;
end;
$$;

create or replace function public.delete_payable(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid;
begin
  select company_id into v_company from public.payables where id = p_id;
  if v_company is null then
    raise exception 'Conta não encontrada.' using errcode = '22023';
  end if;
  perform public.payables_guard(v_company);
  delete from public.payables where id = p_id;
end;
$$;

revoke all on function public.add_payable(uuid, text, text, bigint, date, text), public.mark_payable_paid(uuid, boolean), public.delete_payable(uuid) from public, anon;
grant execute on function public.add_payable(uuid, text, text, bigint, date, text), public.mark_payable_paid(uuid, boolean), public.delete_payable(uuid) to authenticated;
