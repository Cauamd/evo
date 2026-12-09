-- F3 T6, T7 e T8: orçamentos, link público com aprovação e conversão em venda.
-- Orçamento vira venda pela mesma create_sale (estoque, fiado e ficha técnica iguais). Vencido não aprova nem converte.

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  number bigint not null,
  customer_id uuid references public.customers (id) on delete set null,
  customer_name text check (customer_name is null or length(customer_name) <= 120),
  status text not null default 'draft' check (status in ('draft', 'sent', 'approved', 'paid', 'declined')),
  valid_until date not null,
  subtotal_cents bigint not null default 0 check (subtotal_cents >= 0),
  discount_cents bigint not null default 0 check (discount_cents >= 0),
  total_cents bigint not null default 0 check (total_cents >= 0),
  notes text check (notes is null or length(notes) <= 500),
  public_code text not null unique
    default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  decided_at timestamptz,
  decided_ip text,
  sale_id uuid references public.sales (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  unique (company_id, number)
);
create index quotes_company_idx on public.quotes (company_id, created_at desc);
create index quotes_customer_idx on public.quotes (customer_id) where customer_id is not null;

create table public.quote_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  quote_id uuid not null references public.quotes (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  position int not null default 0,
  description text not null check (length(description) between 1 and 200),
  quantity numeric(14, 3) not null check (quantity > 0),
  unit_price_cents bigint not null check (unit_price_cents >= 0),
  discount_cents bigint not null default 0 check (discount_cents >= 0),
  total_cents bigint not null check (total_cents >= 0)
);
create index quote_items_company_idx on public.quote_items (company_id);
create index quote_items_quote_idx on public.quote_items (quote_id, position);

create trigger quotes_updated_at before update on public.quotes for each row execute function public.set_updated_at();

alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;
create policy "quotes: membros leem" on public.quotes for select to authenticated
  using (public.is_member(company_id) and public.module_enabled(company_id, 'quotes'));
create policy "quote_items: membros leem" on public.quote_items for select to authenticated
  using (public.is_member(company_id) and public.module_enabled(company_id, 'quotes'));
-- Escrita só pelas funções abaixo.
revoke all on public.quotes, public.quote_items from public, anon, authenticated;
grant select on public.quotes, public.quote_items to authenticated;

-- Validade padrão (dias) em companies.settings.quote_validity_days; sem isso, 7.
create or replace function public.quote_effective_status(p_status text, p_valid_until date)
returns text
language sql
stable
set search_path = ''
as $$
  select case when p_status in ('draft', 'sent') and p_valid_until < (now() at time zone 'America/Sao_Paulo')::date
              then 'expired' else p_status end;
$$;

-- Grava rascunho ou envia: p_quote = {id?, customer_id?, customer_name?, notes?, valid_until?, discount_cents?,
--   send?: bool, items: [{product_id, description?, quantity, unit_price_cents, discount_cents?}]}
create or replace function public.save_quote(p_company uuid, p_quote jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_q public.quotes;
  v_item jsonb;
  v_prod public.products;
  v_qty numeric;
  v_price bigint;
  v_disc bigint;
  v_linha bigint;
  v_subtotal bigint := 0;
  v_qdisc bigint;
  v_valid date;
  v_dias int;
  v_pos int := 0;
  v_status text;
begin
  if auth.uid() is null or not public.is_member(p_company) then
    raise exception 'Você não faz parte desta empresa.' using errcode = '42501';
  end if;
  if not public.module_enabled(p_company, 'quotes') then
    raise exception 'O módulo Orçamentos está desligado.' using errcode = '42501';
  end if;
  if not public.can_write(p_company) then
    raise exception 'Você não tem permissão para fazer isso.' using errcode = '42501';
  end if;
  if not public.plan_allows(p_company, 'orcamento-link') then
    raise exception 'Orçamento por link faz parte do plano Completo.' using errcode = '53400', hint = 'quotes';
  end if;
  if jsonb_typeof(p_quote -> 'items') <> 'array' or jsonb_array_length(p_quote -> 'items') = 0 then
    raise exception 'Adicione pelo menos um item ao orçamento.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_quote -> 'items') > 200 then
    raise exception 'Orçamento com itens demais.' using errcode = '22023';
  end if;

  begin
    v_id := nullif(p_quote ->> 'id', '')::uuid;
    v_qdisc := coalesce((p_quote ->> 'discount_cents')::bigint, 0);
    v_valid := nullif(p_quote ->> 'valid_until', '')::date;
  exception when invalid_text_representation or numeric_value_out_of_range or invalid_datetime_format then
    raise exception 'Dados do orçamento inválidos.' using errcode = '22023';
  end;
  if v_qdisc < 0 then
    raise exception 'O desconto não pode ser negativo.' using errcode = '22023';
  end if;
  if v_valid is null then
    select coalesce((c.settings ->> 'quote_validity_days')::int, 7) into v_dias from public.companies c where c.id = p_company;
    v_valid := (now() at time zone 'America/Sao_Paulo')::date + coalesce(v_dias, 7);
  end if;
  v_status := case when coalesce((p_quote ->> 'send')::boolean, false) then 'sent' else 'draft' end;

  if v_id is not null then
    select * into v_q from public.quotes where id = v_id and company_id = p_company for update;
    if found then
      if v_q.status not in ('draft', 'sent') then
        raise exception 'Este orçamento já foi decidido e não pode mais ser alterado.' using errcode = '22023';
      end if;
      delete from public.quote_items where quote_id = v_id;
    end if;
  end if;

  if v_q.id is null then
    v_id := coalesce(v_id, gen_random_uuid());
    insert into public.quotes (id, company_id, number, valid_until, status)
    values (v_id, p_company, public.next_number(p_company, 'quote'), v_valid, v_status);
  end if;

  for v_item in select * from jsonb_array_elements(p_quote -> 'items') loop
    begin
      v_qty := (v_item ->> 'quantity')::numeric;
      v_price := (v_item ->> 'unit_price_cents')::bigint;
      v_disc := coalesce((v_item ->> 'discount_cents')::bigint, 0);
    exception when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'Item inválido.' using errcode = '22023';
    end;
    select * into v_prod from public.products
    where id = nullif(v_item ->> 'product_id', '')::uuid and company_id = p_company;
    if not found then
      raise exception 'Produto não encontrado.' using errcode = '22023';
    end if;
    if v_qty is null or v_qty <= 0 or v_price is null or v_price < 0 or v_disc < 0 then
      raise exception 'Item inválido.' using errcode = '22023';
    end if;
    v_linha := round(v_qty * v_price)::bigint - v_disc;
    if v_linha < 0 then
      raise exception 'O desconto do item não pode passar do valor.' using errcode = '22023';
    end if;
    v_subtotal := v_subtotal + v_linha;
    insert into public.quote_items (company_id, quote_id, product_id, position, description, quantity, unit_price_cents, discount_cents, total_cents)
    values (p_company, v_id, v_prod.id, v_pos,
            left(coalesce(nullif(btrim(v_item ->> 'description'), ''), v_prod.name), 200), v_qty, v_price, v_disc, v_linha);
    v_pos := v_pos + 1;
  end loop;
  if v_qdisc > v_subtotal then
    raise exception 'O desconto não pode passar do total.' using errcode = '22023';
  end if;

  if nullif(p_quote ->> 'customer_id', '') is not null and not exists (
    select 1 from public.customers where id = (p_quote ->> 'customer_id')::uuid and company_id = p_company) then
    raise exception 'Cliente não encontrado.' using errcode = '22023';
  end if;
  update public.quotes
    set customer_id = nullif(p_quote ->> 'customer_id', '')::uuid,
        customer_name = nullif(btrim(coalesce(p_quote ->> 'customer_name', '')), ''),
        notes = nullif(btrim(coalesce(p_quote ->> 'notes', '')), ''),
        valid_until = v_valid, status = v_status,
        subtotal_cents = v_subtotal, discount_cents = v_qdisc, total_cents = v_subtotal - v_qdisc
  where id = v_id;
  select * into v_q from public.quotes where id = v_id;
  return jsonb_build_object('id', v_q.id, 'number', v_q.number, 'status', v_q.status, 'total_cents', v_q.total_cents,
                            'public_code', v_q.public_code);
end;
$$;

-- Cancela/recusa pelo lado da empresa (vira "recusado").
create or replace function public.decline_quote_internal(p_quote uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q public.quotes;
begin
  select * into v_q from public.quotes where id = p_quote;
  if not found or not public.is_member(v_q.company_id) or not public.can_write(v_q.company_id) then
    raise exception 'Orçamento não encontrado.' using errcode = '42501';
  end if;
  if v_q.status not in ('draft', 'sent', 'approved') then
    raise exception 'Este orçamento não pode mais ser recusado.' using errcode = '22023';
  end if;
  update public.quotes set status = 'declined', decided_at = now() where id = p_quote;
end;
$$;

-- Link público -------------------------------------------------------------------------------
-- Só mostra o primeiro nome do cliente. Nada de ids, custos ou contatos do cliente.
create or replace function public.public_quote(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q public.quotes;
  v_comp public.companies;
  v_nome text;
begin
  if p_code is null or length(p_code) <> 64 then
    return null;
  end if;
  select * into v_q from public.quotes where public_code = p_code and status <> 'draft';
  if not found then
    return null;
  end if;
  select * into v_comp from public.companies where id = v_q.company_id;
  select split_part(btrim(coalesce(c.name, v_q.customer_name, '')), ' ', 1) into v_nome
  from (select 1) x left join public.customers c on c.id = v_q.customer_id;
  return jsonb_build_object(
    'company_name', v_comp.name, 'company_phone', v_comp.phone, 'company_logo_url', v_comp.logo_url,
    'number', v_q.number, 'status', public.quote_effective_status(v_q.status, v_q.valid_until),
    'valid_until', v_q.valid_until, 'customer_first_name', nullif(v_nome, ''), 'notes', v_q.notes,
    'subtotal_cents', v_q.subtotal_cents, 'discount_cents', v_q.discount_cents, 'total_cents', v_q.total_cents,
    'items', coalesce((select jsonb_agg(jsonb_build_object('description', i.description, 'quantity', i.quantity,
        'unit_price_cents', i.unit_price_cents, 'discount_cents', i.discount_cents, 'total_cents', i.total_cents) order by i.position)
      from public.quote_items i where i.quote_id = v_q.id), '[]'::jsonb));
end;
$$;

-- Cliente aprova ou recusa pelo link. Guarda data e IP no próprio orçamento e na auditoria.
create or replace function public.decide_quote(p_code text, p_approve boolean, p_ip text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q public.quotes;
  v_ip text;
begin
  if p_code is null or length(p_code) <> 64 then
    raise exception 'Orçamento não encontrado.' using errcode = 'P0002';
  end if;
  select * into v_q from public.quotes where public_code = p_code and status <> 'draft' for update;
  if not found then
    raise exception 'Orçamento não encontrado.' using errcode = 'P0002';
  end if;
  if public.quote_effective_status(v_q.status, v_q.valid_until) = 'expired' then
    raise exception 'Este orçamento venceu. Peça um novo ao vendedor.' using errcode = '22023';
  end if;
  if v_q.status <> 'sent' then
    -- Repetir a mesma decisão é inofensivo; trocar depois de decidido não.
    if (v_q.status = 'approved' and p_approve) or (v_q.status = 'declined' and not p_approve) then
      return jsonb_build_object('status', v_q.status);
    end if;
    raise exception 'Este orçamento já foi respondido.' using errcode = '22023';
  end if;
  -- p_ip vem do servidor do app (IP de quem abriu o link); sem ele, vale o cabeçalho da requisição.
  v_ip := coalesce(nullif(btrim(p_ip), ''), nullif(split_part(coalesce(current_setting('request.headers', true)::jsonb ->> 'x-forwarded-for', ''), ',', 1), ''), 'desconhecido');
  update public.quotes
    set status = case when p_approve then 'approved' else 'declined' end, decided_at = now(), decided_ip = left(btrim(v_ip), 64)
  where id = v_q.id;
  insert into public.audit_logs (company_id, user_id, action, detail)
  values (v_q.company_id, null, case when p_approve then 'quote_approved' else 'quote_declined' end,
          jsonb_build_object('quote', v_q.number, 'ip', left(btrim(v_ip), 64)));
  return jsonb_build_object('status', case when p_approve then 'approved' else 'declined' end);
end;
$$;

-- Conversão em venda ----------------------------------------------------------------------------
-- p_payments: lista no formato de create_sale. Idempotente: o id da venda é o do orçamento.
create or replace function public.convert_quote_to_sale(p_quote uuid, p_payments jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q public.quotes;
  v_sale jsonb;
  v_pago boolean;
begin
  select * into v_q from public.quotes where id = p_quote for update;
  if not found or not public.is_member(v_q.company_id) then
    raise exception 'Orçamento não encontrado.' using errcode = '42501';
  end if;
  if v_q.sale_id is not null then
    return jsonb_build_object('id', v_q.sale_id, 'duplicate', true);
  end if;
  if v_q.status not in ('sent', 'approved') then
    raise exception 'Só dá para virar venda um orçamento enviado ou aprovado.' using errcode = '22023';
  end if;
  if v_q.valid_until < (now() at time zone 'America/Sao_Paulo')::date and v_q.status = 'sent' then
    raise exception 'Este orçamento venceu. Faça um novo.' using errcode = '22023';
  end if;
  v_sale := public.create_sale(v_q.company_id, jsonb_build_object(
    'id', v_q.id, 'customer_id', v_q.customer_id, 'discount_cents', v_q.discount_cents,
    'notes', 'Orçamento nº ' || v_q.number,
    'items', (select jsonb_agg(jsonb_build_object('product_id', i.product_id, 'quantity', i.quantity,
                'unit_price_cents', i.unit_price_cents, 'discount_cents', i.discount_cents) order by i.position)
              from public.quote_items i where i.quote_id = v_q.id),
    'payments', coalesce(p_payments, '[]'::jsonb)));
  select not exists (select 1 from jsonb_array_elements(coalesce(p_payments, '[]'::jsonb)) p where p ->> 'method' = 'store_credit') into v_pago;
  update public.quotes set sale_id = v_q.id, status = case when v_pago then 'paid' else 'approved' end where id = v_q.id;
  return v_sale;
end;
$$;

revoke all on function public.quote_effective_status(text, date), public.save_quote(uuid, jsonb),
  public.decline_quote_internal(uuid), public.public_quote(text), public.decide_quote(text, boolean, text),
  public.convert_quote_to_sale(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.quote_effective_status(text, date), public.save_quote(uuid, jsonb),
  public.decline_quote_internal(uuid), public.convert_quote_to_sale(uuid, jsonb) to authenticated;
grant execute on function public.public_quote(text), public.decide_quote(text, boolean, text) to anon, authenticated;
