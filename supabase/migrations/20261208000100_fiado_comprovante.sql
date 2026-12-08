-- Fase 2, T2: fiado (recebimento parcial ou total) e comprovante com link público.
--
-- 1. receivable_payments guarda cada recebimento de um fiado (sale_payments.method = 'store_credit').
-- 2. receive_payment registra o recebimento; quando a soma fecha o valor, o fiado fica pago.
-- 3. receivables lista o que ainda falta receber, com vencimento e atraso.
-- 4. sales.receipt_token é o código difícil de adivinhar do link do comprovante.
-- 5. public_receipt (anon) devolve só o que o comprovante pode mostrar: empresa, itens, total, pagamento
--    e o primeiro nome do cliente.

-- ---------------------------------------------------------------------------
-- Recebimentos do fiado
-- ---------------------------------------------------------------------------
create table public.receivable_payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  sale_payment_id uuid not null references public.sale_payments (id) on delete cascade,
  amount_cents bigint not null check (amount_cents > 0),
  method text not null check (method in ('cash', 'pix', 'card')),
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);

create index receivable_payments_company_idx on public.receivable_payments (company_id, paid_at desc);
create index receivable_payments_payment_idx on public.receivable_payments (sale_payment_id);

alter table public.receivable_payments enable row level security;

create policy "receivable_payments: membros leem com Vendas ligado" on public.receivable_payments
  for select to authenticated using (public.module_enabled(company_id, 'sales'));

revoke all on public.receivable_payments from public, anon, authenticated;
grant select on public.receivable_payments to authenticated;

-- ---------------------------------------------------------------------------
-- Código do comprovante (dois UUIDs aleatórios sem hífen = 64 caracteres, 244 bits)
-- ---------------------------------------------------------------------------
alter table public.sales
  add column receipt_token text not null
  default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''));

create unique index sales_receipt_token_idx on public.sales (receipt_token);

-- ---------------------------------------------------------------------------
-- Receber um fiado
-- ---------------------------------------------------------------------------
-- Devolve o que ainda falta receber depois deste recebimento (0 = quitado).
create or replace function public.receive_payment(
  p_sale_payment uuid,
  p_amount_cents bigint,
  p_method text,
  p_paid_at timestamptz default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pay public.sale_payments;
  v_sale public.sales;
  v_recebido bigint;
  v_falta bigint;
begin
  select * into v_pay from public.sale_payments where id = p_sale_payment for update;
  if not found or not public.is_member(v_pay.company_id) then
    raise exception 'Fiado não encontrado.' using errcode = '42501';
  end if;
  if not public.module_enabled(v_pay.company_id, 'sales') then
    raise exception 'O módulo Vendas está desligado.' using errcode = '42501';
  end if;
  if not public.can_write(v_pay.company_id) then
    raise exception 'Você não pode registrar recebimentos nesta empresa.' using errcode = '42501';
  end if;
  if v_pay.method <> 'store_credit' then
    raise exception 'Só o fiado recebe pagamentos depois da venda.' using errcode = '23514';
  end if;
  select * into v_sale from public.sales where id = v_pay.sale_id;
  if v_sale.status = 'canceled' then
    raise exception 'A venda foi cancelada.' using errcode = '23514';
  end if;
  if v_pay.paid_at is not null then
    raise exception 'Este fiado já foi quitado.' using errcode = '23514';
  end if;
  if p_method is null or p_method not in ('cash', 'pix', 'card') then
    raise exception 'Escolha como foi o pagamento: dinheiro, Pix ou cartão.' using errcode = '22023';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'Informe um valor maior que zero.' using errcode = '22023';
  end if;

  select coalesce(sum(amount_cents), 0) into v_recebido
  from public.receivable_payments where sale_payment_id = p_sale_payment;
  v_falta := v_pay.amount_cents - v_recebido;
  if p_amount_cents > v_falta then
    raise exception 'O valor passa do que falta receber.' using errcode = '23514';
  end if;

  insert into public.receivable_payments (company_id, sale_payment_id, amount_cents, method, paid_at)
  values (v_pay.company_id, p_sale_payment, p_amount_cents, p_method,
          least(coalesce(p_paid_at, now()), now()));

  v_falta := v_falta - p_amount_cents;
  if v_falta = 0 then
    update public.sale_payments set paid_at = now() where id = p_sale_payment;
  end if;
  return v_falta;
end;
$$;

-- ---------------------------------------------------------------------------
-- A receber
-- ---------------------------------------------------------------------------
-- Fiados de vendas confirmadas que ainda não foram quitados.
create or replace function public.receivables(p_company uuid)
returns table (
  sale_payment_id uuid,
  sale_id uuid,
  sale_number bigint,
  customer_id uuid,
  customer_name text,
  customer_phone text,
  sold_at timestamptz,
  amount_cents bigint,
  received_cents bigint,
  due_date date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_member(p_company) then
    raise exception 'Empresa não encontrada.' using errcode = '42501';
  end if;
  if not public.module_enabled(p_company, 'sales') then
    raise exception 'O módulo Vendas está desligado.' using errcode = '42501';
  end if;
  return query
  select pay.id, s.id, s.number, s.customer_id, c.name, c.phone, s.sold_at, pay.amount_cents,
         coalesce(r.recebido, 0)::bigint, pay.due_date
  from public.sale_payments pay
  join public.sales s on s.id = pay.sale_id
  left join public.customers c on c.id = s.customer_id
  left join lateral (
    select sum(rp.amount_cents) as recebido
    from public.receivable_payments rp where rp.sale_payment_id = pay.id
  ) r on true
  where pay.company_id = p_company
    and pay.method = 'store_credit'
    and pay.paid_at is null
    and s.status = 'confirmed'
  order by pay.due_date, s.number;
end;
$$;

-- ---------------------------------------------------------------------------
-- Comprovante público (sem login)
-- ---------------------------------------------------------------------------
-- Só devolve o que o comprovante mostra. Cliente: apenas o primeiro nome. Nada de ids, custos ou contatos.
create or replace function public.public_receipt(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_sale public.sales;
  v_comp public.companies;
  v_cliente text;
begin
  if p_token is null or length(p_token) <> 64 then
    return null;
  end if;
  select * into v_sale from public.sales where receipt_token = p_token;
  if not found then
    return null;
  end if;
  select * into v_comp from public.companies where id = v_sale.company_id;
  if v_sale.customer_id is not null then
    select split_part(btrim(name), ' ', 1) into v_cliente from public.customers where id = v_sale.customer_id;
  end if;

  return jsonb_build_object(
    'company_name', v_comp.name,
    'company_phone', v_comp.phone,
    'company_logo_url', v_comp.logo_url,
    'number', v_sale.number,
    'sold_at', v_sale.sold_at,
    'status', v_sale.status,
    'customer_first_name', nullif(v_cliente, ''),
    'subtotal_cents', v_sale.subtotal_cents,
    'discount_cents', v_sale.discount_cents,
    'surcharge_cents', v_sale.surcharge_cents,
    'total_cents', v_sale.total_cents,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'description', i.description, 'quantity', i.quantity, 'unit_price_cents', i.unit_price_cents,
        'discount_cents', i.discount_cents, 'surcharge_cents', i.surcharge_cents, 'total_cents', i.total_cents)
        order by i.position)
      from public.sale_items i where i.sale_id = v_sale.id), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'method', p.method, 'amount_cents', p.amount_cents, 'due_date', p.due_date,
        'paid', p.paid_at is not null) order by p.created_at, p.id)
      from public.sale_payments p where p.sale_id = v_sale.id), '[]'::jsonb)
  );
end;
$$;

revoke all on function
  public.receive_payment(uuid, bigint, text, timestamptz), public.receivables(uuid), public.public_receipt(text)
  from public, anon, authenticated;

grant execute on function
  public.receive_payment(uuid, bigint, text, timestamptz), public.receivables(uuid)
  to authenticated;
grant execute on function public.public_receipt(text) to anon, authenticated;
