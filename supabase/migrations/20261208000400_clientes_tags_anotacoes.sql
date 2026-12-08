-- F2 T5: tags de cliente, anotações de atendimento, aviso de duplicidade e produtos mais comprados.

-- Tags -----------------------------------------------------------------------
-- A coluna já existe. Aqui ela passa a ser normalizada: minúsculas, sem espaço nas pontas,
-- sem repetição, até 10 tags de até 30 letras.
create or replace function public.customers_normalize_tags()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_tags text[];
begin
  select coalesce(array_agg(t order by first_pos), '{}')
    into v_tags
  from (
    select t, min(ord) as first_pos
    from (
      select lower(btrim(x)) as t, ord
      from unnest(coalesce(new.tags, '{}')) with ordinality as u(x, ord)
    ) a
    where t <> ''
    group by t
  ) b;
  if array_length(v_tags, 1) > 10 then
    raise exception 'Use até 10 tags por cliente.' using errcode = '23514';
  end if;
  if exists (select 1 from unnest(v_tags) t where length(t) > 30) then
    raise exception 'Cada tag pode ter até 30 letras.' using errcode = '23514';
  end if;
  new.tags := v_tags;
  return new;
end;
$$;

create trigger customers_tags before insert or update of tags on public.customers
  for each row execute function public.customers_normalize_tags();
revoke all on function public.customers_normalize_tags() from public, anon;

create index customers_tags_idx on public.customers using gin (tags);

-- Anotações de atendimento ------------------------------------------------------
create table public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);

create index customer_notes_company_idx on public.customer_notes (company_id);
create index customer_notes_customer_idx on public.customer_notes (customer_id, created_at desc);

-- A anotação sempre fica na empresa do cliente.
create or replace function public.customer_notes_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.customers c where c.id = new.customer_id and c.company_id = new.company_id) then
    raise exception 'Cliente não encontrado.' using errcode = '23514';
  end if;
  new.body := btrim(new.body);
  return new;
end;
$$;

create trigger customer_notes_check before insert on public.customer_notes
  for each row execute function public.customer_notes_check();
revoke all on function public.customer_notes_check() from public, anon;

alter table public.customer_notes enable row level security;

create policy "customer_notes: membros leem" on public.customer_notes
  for select to authenticated using (public.module_enabled(company_id, 'customer_history'));
create policy "customer_notes: membros anotam" on public.customer_notes
  for insert to authenticated
  with check (public.module_enabled(company_id, 'customer_history') and public.can_write(company_id) and created_by = auth.uid());
-- Anotação não se edita (é registro do atendimento). Apaga quem escreveu ou o dono.
create policy "customer_notes: autor ou dono apaga" on public.customer_notes
  for delete to authenticated
  using (public.can_write(company_id) and (created_by = auth.uid() or public.has_role(company_id, 'owner')));

revoke all on public.customer_notes from public, anon, authenticated;
grant select, delete on public.customer_notes to authenticated;
grant insert (id, company_id, customer_id, body, created_by) on public.customer_notes to authenticated;

-- Duplicidade -------------------------------------------------------------------
-- Clientes que já usam o mesmo telefone ou documento. p_exclude tira o próprio cliente na edição.
create or replace function public.find_duplicate_customers(
  p_company uuid,
  p_phone text,
  p_document text,
  p_exclude uuid default null
)
returns table (customer_id uuid, name text, phone text, document text, reason text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_phone text := nullif(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), '');
  v_doc text := nullif(regexp_replace(coalesce(p_document, ''), '\D', '', 'g'), '');
begin
  if not public.is_member(p_company) then
    raise exception 'Empresa não encontrada.' using errcode = '42501';
  end if;
  if not public.module_enabled(p_company, 'customers') then
    raise exception 'O módulo Clientes está desligado.' using errcode = '42501';
  end if;
  return query
  select c.id, c.name, c.phone, c.document,
         case when v_phone is not null and c.phone = v_phone and v_doc is not null and c.document = v_doc then 'phone_document'
              when v_phone is not null and c.phone = v_phone then 'phone'
              else 'document' end
  from public.customers c
  where c.company_id = p_company
    and (p_exclude is null or c.id <> p_exclude)
    and ((v_phone is not null and c.phone = v_phone) or (v_doc is not null and c.document = v_doc))
  order by c.name
  limit 5;
end;
$$;

-- Mais comprados ----------------------------------------------------------------
create or replace function public.customer_top_products(p_customer uuid)
returns table (product_id uuid, name text, quantity numeric, total_cents bigint, last_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid;
begin
  select company_id into v_company from public.customers where id = p_customer;
  if v_company is null or not public.is_member(v_company) then
    raise exception 'Cliente não encontrado.' using errcode = '42501';
  end if;
  if not public.module_enabled(v_company, 'customer_history') then
    raise exception 'O módulo Histórico do cliente está desligado.' using errcode = '42501';
  end if;
  return query
  select i.product_id, p.name, sum(i.quantity), sum(i.total_cents)::bigint, max(s.sold_at)
  from public.sale_items i
  join public.sales s on s.id = i.sale_id and s.status = 'confirmed' and s.customer_id = p_customer
  join public.products p on p.id = i.product_id
  where s.company_id = v_company
  group by i.product_id, p.name
  order by sum(i.quantity) desc, max(s.sold_at) desc
  limit 5;
end;
$$;

grant execute on function public.find_duplicate_customers(uuid, text, text, uuid) to authenticated;
grant execute on function public.customer_top_products(uuid) to authenticated;
revoke execute on function public.find_duplicate_customers(uuid, text, text, uuid) from public, anon;
revoke execute on function public.customer_top_products(uuid) from public, anon;
