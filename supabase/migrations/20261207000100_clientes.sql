-- Evo, Fase 1 (T3): clientes. Dono e funcionário cadastram; cliente com venda não se apaga (inativa).
-- `stage` e `stage_since` servem ao Funil de clientes (ADR 0003).

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 120),
  phone text check (phone is null or phone ~ '^[0-9]{10,13}$'),
  email text check (email is null or (email = lower(btrim(email)) and position('@' in email) > 1)),
  document text check (document is null or document ~ '^([0-9]{11}|[0-9]{14})$'),
  address jsonb not null default '{}'::jsonb,
  birthday date,
  notes text check (notes is null or length(notes) <= 2000),
  tags text[] not null default '{}',
  stage text not null default 'talking' check (stage in ('talking', 'in_progress', 'done')),
  stage_since timestamptz not null default now(),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);

create index customers_company_idx on public.customers (company_id);
create index customers_nome_idx on public.customers (company_id, lower(name));
create index customers_phone_idx on public.customers (company_id, phone) where phone is not null;
create index customers_document_idx on public.customers (company_id, document) where document is not null;

create trigger customers_updated_at before update on public.customers
  for each row execute function public.set_updated_at();

-- Mudou de etapa no funil: marca desde quando.
create or replace function public.customers_stage_since()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.stage is distinct from old.stage then
    new.stage_since := now();
  end if;
  return new;
end;
$$;

create trigger customers_stage before update on public.customers
  for each row execute function public.customers_stage_since();

alter table public.customers enable row level security;

create policy "customers: membros leem" on public.customers
  for select to authenticated using (public.module_enabled(company_id, 'customers'));
create policy "customers: membros cadastram" on public.customers
  for insert to authenticated
  with check (public.module_enabled(company_id, 'customers') and public.can_write(company_id));
create policy "customers: membros alteram" on public.customers
  for update to authenticated
  using (public.module_enabled(company_id, 'customers'))
  with check (public.can_write(company_id));
create policy "customers: dono apaga" on public.customers
  for delete to authenticated using (public.has_role(company_id, 'owner'));

revoke all on public.customers from public, anon, authenticated;
grant select, delete on public.customers to authenticated;
grant insert (id, company_id, name, phone, email, document, address, birthday, notes, tags, stage, active)
  on public.customers to authenticated;
grant update (name, phone, email, document, address, birthday, notes, tags, stage, active)
  on public.customers to authenticated;

revoke all on function public.customers_stage_since() from public, anon;
