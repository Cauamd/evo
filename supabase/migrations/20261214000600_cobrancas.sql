-- F4 T7: Cobranças (Pix, boleto e cartão) na conta Asaas do próprio cliente (ADR 0027). Recurso 'cobranca' (Deluxe).
-- A chave da API fica no Vault e só o service_role (Edge Functions) lê. A baixa só acontece pelo webhook do Asaas,
-- conferido por um token próprio da empresa e sem repetir evento. Web e app nunca marcam cobrança como paga.

-- Conta de cobrança ligada (uma por empresa).
create table public.gateway_accounts (
  company_id uuid primary key references public.companies (id) on delete cascade,
  provider text not null default 'asaas' check (provider = 'asaas'),
  environment text not null check (environment in ('sandbox', 'production')),
  key_hint text not null check (length(key_hint) between 1 and 4),
  secret_id uuid not null,
  webhook_token_hash text not null,
  webhook_ref text,
  -- Taxas do contrato, em %, que o dono informa (só para mostrar quanto cai líquido).
  fees jsonb not null default '{"pix": 0.99, "boleto": 1.99, "card": 3.49}'::jsonb,
  connected_at timestamptz not null default now(),
  connected_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
create trigger gateway_accounts_updated_at before update on public.gateway_accounts for each row execute function public.set_updated_at();
alter table public.gateway_accounts enable row level security;
create policy "gateway_accounts: membros leem" on public.gateway_accounts for select to authenticated
  using (public.is_member(company_id));
revoke all on public.gateway_accounts from anon, authenticated;
-- Nada de segredo nem de hash para o cliente: só o que a tela mostra.
grant select (company_id, provider, environment, key_hint, fees, connected_at, updated_at) on public.gateway_accounts to authenticated;

-- Cliente do Evo ↔ cliente no Asaas (por ambiente).
create table public.gateway_customers (
  company_id uuid not null references public.companies (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  environment text not null check (environment in ('sandbox', 'production')),
  provider_ref text not null check (length(provider_ref) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (company_id, customer_id, environment)
);
alter table public.gateway_customers enable row level security;
revoke all on public.gateway_customers from anon, authenticated;

-- Eventos do webhook já tratados (o Asaas reenvia: o mesmo id nunca é aplicado duas vezes).
create table public.gateway_events (
  company_id uuid not null references public.companies (id) on delete cascade,
  event_id text not null check (length(event_id) between 1 and 120),
  event text not null,
  payment_ref text,
  received_at timestamptz not null default now(),
  primary key (company_id, event_id)
);
create index gateway_events_company_idx on public.gateway_events (company_id, received_at desc);
alter table public.gateway_events enable row level security;
revoke all on public.gateway_events from anon, authenticated;

create table public.charges (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  number int not null,
  customer_id uuid not null references public.customers (id),
  -- Fiado de origem (sale_payments com store_credit). Sem origem = cobrança avulsa.
  sale_payment_id uuid references public.sale_payments (id),
  amount_cents bigint not null check (amount_cents >= 500),
  method text not null check (method in ('pix', 'boleto', 'card')),
  due_on date not null,
  description text not null check (length(btrim(description)) between 2 and 200),
  status text not null default 'pending' check (status in ('pending', 'paid', 'canceled', 'refunded')),
  environment text not null check (environment in ('sandbox', 'production')),
  provider text not null default 'asaas',
  provider_ref text not null check (length(provider_ref) between 1 and 80),
  pix_code text check (pix_code is null or length(pix_code) <= 600),
  boleto_line text check (boleto_line is null or length(boleto_line) <= 80),
  link text check (link is null or (length(link) <= 400 and link ~ '^https://')),
  paid_cents bigint,
  paid_at timestamptz,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  unique (company_id, number),
  unique (provider, provider_ref)
);
create index charges_company_idx on public.charges (company_id, created_at desc);
create index charges_customer_idx on public.charges (customer_id);
create index charges_sale_payment_idx on public.charges (sale_payment_id) where sale_payment_id is not null;
create trigger charges_updated_at before update on public.charges for each row execute function public.set_updated_at();
alter table public.charges enable row level security;
create policy "charges: quem cuida de vendas, caixa ou clientes lê" on public.charges for select to authenticated
  using (public.is_member(company_id) and public.can_screen_any(company_id, array['sales', 'cash', 'customers'], 'view'));
revoke all on public.charges from anon, authenticated;
grant select on public.charges to authenticated;

-- Fiado pago pela cobrança: guarda de onde veio, aceita boleto e não entra na gaveta do caixa (o dinheiro cai na conta do Asaas).
alter table public.receivable_payments add column charge_id uuid references public.charges (id);
alter table public.receivable_payments drop constraint receivable_payments_method_check;
alter table public.receivable_payments add constraint receivable_payments_method_check check (method in ('cash', 'pix', 'card', 'boleto'));
do $patch$
declare
  v_def text;
  v_novo text;
begin
  v_def := pg_get_functiondef('public.cash_on_receivable_payment()'::regprocedure);
  v_novo := regexp_replace(v_def, E'\nbegin\n', E'\nbegin\n  -- Pago pela cobrança: o dinheiro cai na conta do Asaas, não na gaveta.\n  if new.charge_id is not null then\n    return new;\n  end if;\n');
  if v_novo = v_def then
    raise exception 'cash_on_receivable_payment: início não encontrado';
  end if;
  execute v_novo;
end;
$patch$;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('stock_low', 'receivable_due', 'subscription', 'birthday', 'customer_idle', 'charge_paid'));

/* ───────────── Conferências ───────────── */

-- Quem cobra: quem recebe fiado (Vendas, Caixa ou Clientes com edição), no Deluxe, com a conta ligada.
create or replace function public.charge_guard(p_company uuid, p_user uuid, p_need_gateway boolean default true)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  select m.role into v_role from public.company_members m
  where m.company_id = p_company and m.user_id = p_user and m.active;
  if p_user is null or v_role is null then
    raise exception 'Você não faz parte desta empresa.' using errcode = '42501';
  end if;
  -- Dentro da Edge Function (service_role) o auth.uid() é nulo: as checagens que dependem dele valem só com o JWT da pessoa.
  if auth.uid() is not null then
    if auth.uid() <> p_user or not public.can_write(p_company)
       or not public.can_screen_any(p_company, array['sales', 'cash', 'customers'], 'edit') then
      raise exception 'Seu acesso não libera cobranças. Peça ao dono.' using errcode = '42501';
    end if;
  end if;
  if not public.plan_allows(p_company, 'cobranca') then
    raise exception 'A cobrança por Pix, boleto e cartão faz parte do plano Deluxe.' using errcode = '53400', hint = 'cobranca';
  end if;
  if p_need_gateway and not exists (select 1 from public.gateway_accounts g where g.company_id = p_company) then
    raise exception 'Ligue a sua conta Asaas em Configurações → Cobrança.' using errcode = '55000';
  end if;
end;
$$;
revoke all on function public.charge_guard(uuid, uuid, boolean) from public, anon, authenticated;

/* ───────────── Conexão (Edge Function asaas-connect) ───────────── */

-- Antes de falar com o Asaas: só o dono liga a conta.
create or replace function public.gateway_connect_check(p_company uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') or not public.can_write(p_company) then
    raise exception 'Só o dono liga a conta de cobrança.' using errcode = '42501';
  end if;
  if not public.plan_allows(p_company, 'cobranca') then
    raise exception 'A cobrança por Pix, boleto e cartão faz parte do plano Deluxe.' using errcode = '53400', hint = 'cobranca';
  end if;
  return jsonb_build_object('webhook_ref', (select g.webhook_ref from public.gateway_accounts g where g.company_id = p_company));
end;
$$;
revoke all on function public.gateway_connect_check(uuid) from public, anon;
grant execute on function public.gateway_connect_check(uuid) to authenticated;

-- Guarda a chave no Vault e o hash do token do webhook. Só a Edge Function (service_role).
create or replace function public.gateway_save(
  p_company uuid, p_user uuid, p_environment text, p_key text, p_token text, p_webhook_ref text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret uuid;
  v_nome text := 'asaas_key_' || p_company;
begin
  if not exists (select 1 from public.company_members m where m.company_id = p_company and m.user_id = p_user and m.role = 'owner' and m.active) then
    raise exception 'Só o dono liga a conta de cobrança.' using errcode = '42501';
  end if;
  if p_environment not in ('sandbox', 'production') or length(coalesce(p_key, '')) < 20 or length(coalesce(p_token, '')) < 32 then
    raise exception 'Dados da conexão inválidos.' using errcode = '22023';
  end if;
  select g.secret_id into v_secret from public.gateway_accounts g where g.company_id = p_company;
  if v_secret is not null and exists (select 1 from vault.secrets s where s.id = v_secret) then
    perform vault.update_secret(v_secret, p_key);
  else
    delete from vault.secrets s where s.name = v_nome;
    v_secret := vault.create_secret(p_key, v_nome, 'Chave Asaas da empresa (Evo)');
  end if;
  insert into public.gateway_accounts (company_id, environment, key_hint, secret_id, webhook_token_hash, webhook_ref, connected_by)
  values (p_company, p_environment, right(p_key, 4), v_secret, encode(extensions.digest(p_token, 'sha256'), 'hex'), p_webhook_ref, p_user)
  on conflict (company_id) do update
    set environment = excluded.environment, key_hint = excluded.key_hint, secret_id = excluded.secret_id,
        webhook_token_hash = excluded.webhook_token_hash, webhook_ref = excluded.webhook_ref,
        connected_at = now(), connected_by = excluded.connected_by;
  insert into public.audit_logs (company_id, user_id, action, detail)
  values (p_company, p_user, 'gateway.connect', jsonb_build_object('provider', 'asaas', 'environment', p_environment, 'hint', right(p_key, 4)));
end;
$$;
revoke all on function public.gateway_save(uuid, uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.gateway_save(uuid, uuid, text, text, text, text) to service_role;

-- A chave para falar com o Asaas. Só a Edge Function (service_role).
create or replace function public.gateway_secret(p_company uuid)
returns table (environment text, api_key text, webhook_ref text)
language sql
stable
security definer
set search_path = ''
as $$
  select g.environment, s.decrypted_secret, g.webhook_ref
  from public.gateway_accounts g join vault.decrypted_secrets s on s.id = g.secret_id
  where g.company_id = p_company;
$$;
revoke all on function public.gateway_secret(uuid) from public, anon, authenticated;
grant execute on function public.gateway_secret(uuid) to service_role;

-- Desliga a conta: apaga a chave do Vault. Cobranças já criadas ficam no histórico.
create or replace function public.gateway_remove(p_company uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret uuid;
begin
  if not exists (select 1 from public.company_members m where m.company_id = p_company and m.user_id = p_user and m.role = 'owner' and m.active) then
    raise exception 'Só o dono desliga a conta de cobrança.' using errcode = '42501';
  end if;
  delete from public.gateway_accounts g where g.company_id = p_company returning g.secret_id into v_secret;
  if v_secret is not null then
    delete from vault.secrets s where s.id = v_secret;
  end if;
  insert into public.audit_logs (company_id, user_id, action, detail)
  values (p_company, p_user, 'gateway.disconnect', jsonb_build_object('provider', 'asaas'));
end;
$$;
revoke all on function public.gateway_remove(uuid, uuid) from public, anon, authenticated;
grant execute on function public.gateway_remove(uuid, uuid) to service_role;

create or replace function public.set_gateway_fees(p_company uuid, p_fees jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k text;
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') or not public.can_write(p_company) then
    raise exception 'Só o dono muda as taxas.' using errcode = '42501';
  end if;
  foreach k in array array['pix', 'boleto', 'card'] loop
    if jsonb_typeof(p_fees -> k) <> 'number' or (p_fees ->> k)::numeric < 0 or (p_fees ->> k)::numeric > 20 then
      raise exception 'Informe as taxas entre 0 e 20%%.' using errcode = '22023';
    end if;
  end loop;
  update public.gateway_accounts
  set fees = jsonb_build_object('pix', (p_fees ->> 'pix')::numeric, 'boleto', (p_fees ->> 'boleto')::numeric, 'card', (p_fees ->> 'card')::numeric)
  where company_id = p_company;
  if not found then
    raise exception 'Ligue a conta de cobrança primeiro.' using errcode = '55000';
  end if;
end;
$$;
revoke all on function public.set_gateway_fees(uuid, jsonb) from public, anon;
grant execute on function public.set_gateway_fees(uuid, jsonb) to authenticated;

/* ───────────── Criar e cancelar (Edge Functions charge-create e charge-cancel) ───────────── */

-- Confere tudo antes de chamar o Asaas e devolve os dados do cliente. Roda com o JWT da pessoa e de novo
-- dentro de charge_record (service_role), com a pessoa passada pela função.
create or replace function public.charge_prepare(
  p_company uuid, p_customer uuid, p_sale_payment uuid, p_amount_cents bigint, p_method text, p_due_on date, p_user uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := coalesce(auth.uid(), p_user);
  v_c public.customers;
  v_pay public.sale_payments;
  v_falta bigint;
  v_env text;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform public.charge_guard(p_company, v_user);
  select * into v_c from public.customers where id = p_customer and company_id = p_company;
  if v_c.id is null then
    raise exception 'Escolha o cliente.' using errcode = '22023';
  end if;
  if v_c.document is null then
    raise exception 'Cadastre o CPF ou CNPJ de % para cobrar pelo Asaas.', v_c.name using errcode = '22023';
  end if;
  if p_method is null or p_method not in ('pix', 'boleto', 'card') then
    raise exception 'Escolha Pix, boleto ou cartão.' using errcode = '22023';
  end if;
  if p_amount_cents is null or p_amount_cents < 500 then
    raise exception 'O Asaas cobra a partir de R$ 5,00.' using errcode = '22023';
  end if;
  if p_due_on is null or p_due_on < v_hoje or p_due_on > v_hoje + 365 then
    raise exception 'Escolha um vencimento de hoje até 1 ano.' using errcode = '22023';
  end if;
  if p_sale_payment is not null then
    select * into v_pay from public.sale_payments where id = p_sale_payment and company_id = p_company;
    if v_pay.id is null or v_pay.method <> 'store_credit' then
      raise exception 'Fiado não encontrado.' using errcode = '22023';
    end if;
    if v_pay.paid_at is not null or exists (select 1 from public.sales s where s.id = v_pay.sale_id and (s.status = 'canceled' or s.customer_id is distinct from p_customer)) then
      raise exception 'Esse fiado já foi quitado, foi cancelado ou é de outro cliente.' using errcode = '23514';
    end if;
    v_falta := v_pay.amount_cents - coalesce((select sum(r.amount_cents) from public.receivable_payments r where r.sale_payment_id = v_pay.id), 0);
    if p_amount_cents > v_falta then
      raise exception 'O valor passa do que falta receber desse fiado.' using errcode = '23514';
    end if;
    if exists (select 1 from public.charges ch where ch.sale_payment_id = v_pay.id and ch.status = 'pending') then
      raise exception 'Esse fiado já tem uma cobrança em aberto.' using errcode = '23505';
    end if;
  end if;
  select g.environment into v_env from public.gateway_accounts g where g.company_id = p_company;
  return jsonb_build_object(
    'environment', v_env,
    'customer', jsonb_build_object('name', v_c.name, 'document', v_c.document, 'email', v_c.email, 'phone', v_c.phone),
    'provider_customer', (select gc.provider_ref from public.gateway_customers gc where gc.company_id = p_company and gc.customer_id = p_customer and gc.environment = v_env)
  );
end;
$$;
revoke all on function public.charge_prepare(uuid, uuid, uuid, bigint, text, date, uuid) from public, anon;
grant execute on function public.charge_prepare(uuid, uuid, uuid, bigint, text, date, uuid) to authenticated, service_role;

-- Grava a cobrança criada no Asaas. Só a Edge Function (service_role).
create or replace function public.charge_record(p_company uuid, p_user uuid, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prep jsonb;
  v_num int;
  v_id uuid;
begin
  v_prep := public.charge_prepare(p_company, (p ->> 'customer_id')::uuid, (p ->> 'sale_payment_id')::uuid,
    (p ->> 'amount_cents')::bigint, p ->> 'method', (p ->> 'due_on')::date, p_user);
  if nullif(p ->> 'provider_customer', '') is not null then
    insert into public.gateway_customers (company_id, customer_id, environment, provider_ref)
    values (p_company, (p ->> 'customer_id')::uuid, v_prep ->> 'environment', p ->> 'provider_customer')
    on conflict (company_id, customer_id, environment) do update set provider_ref = excluded.provider_ref;
  end if;
  perform 1 from public.companies where id = p_company for update;
  select coalesce(max(number), 0) + 1 into v_num from public.charges where company_id = p_company;
  insert into public.charges (company_id, number, customer_id, sale_payment_id, amount_cents, method, due_on, description,
                              environment, provider_ref, pix_code, boleto_line, link, created_by)
  values (p_company, v_num, (p ->> 'customer_id')::uuid, (p ->> 'sale_payment_id')::uuid, (p ->> 'amount_cents')::bigint,
          p ->> 'method', (p ->> 'due_on')::date, btrim(p ->> 'description'), v_prep ->> 'environment', p ->> 'provider_ref',
          nullif(p ->> 'pix_code', ''), nullif(p ->> 'boleto_line', ''), nullif(p ->> 'link', ''), p_user)
  returning id into v_id;
  insert into public.audit_logs (company_id, user_id, action, detail)
  values (p_company, p_user, 'charge.create', jsonb_build_object('number', v_num, 'amount_cents', (p ->> 'amount_cents')::bigint, 'method', p ->> 'method'));
  return jsonb_build_object('id', v_id, 'number', v_num);
end;
$$;
revoke all on function public.charge_record(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.charge_record(uuid, uuid, jsonb) to service_role;

-- Antes de cancelar no Asaas.
create or replace function public.charge_cancel_check(p_charge uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ch public.charges;
begin
  select * into v_ch from public.charges where id = p_charge;
  if v_ch.id is null then
    raise exception 'Cobrança não encontrada.' using errcode = '42501';
  end if;
  perform public.charge_guard(v_ch.company_id, auth.uid());
  if v_ch.status <> 'pending' then
    raise exception 'Só dá para cancelar cobrança em aberto.' using errcode = '23514';
  end if;
  return jsonb_build_object('company_id', v_ch.company_id, 'provider_ref', v_ch.provider_ref, 'environment', v_ch.environment);
end;
$$;
revoke all on function public.charge_cancel_check(uuid) from public, anon;
grant execute on function public.charge_cancel_check(uuid) to authenticated;

create or replace function public.charge_mark_canceled(p_charge uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ch public.charges;
begin
  update public.charges set status = 'canceled', canceled_at = now()
  where id = p_charge and status = 'pending'
  returning * into v_ch;
  if v_ch.id is not null then
    insert into public.audit_logs (company_id, user_id, action, detail)
    values (v_ch.company_id, p_user, 'charge.cancel', jsonb_build_object('number', v_ch.number));
  end if;
end;
$$;
revoke all on function public.charge_mark_canceled(uuid, uuid) from public, anon, authenticated;
grant execute on function public.charge_mark_canceled(uuid, uuid) to service_role;

/* ───────────── Webhook do Asaas ───────────── */

-- p_event: PAYMENT_RECEIVED / PAYMENT_CONFIRMED (paga), PAYMENT_DELETED (cancelada), PAYMENT_REFUNDED (estornada).
-- Devolve o que fez: 'paid', 'canceled', 'refunded', 'duplicate', 'ignored'.
create or replace function public.charge_apply_event(
  p_company uuid, p_token text, p_event_id text, p_event text, p_payment_ref text,
  p_paid_on date default null, p_billing text default null, p_value_cents bigint default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ch public.charges;
  v_falta bigint;
  v_pago bigint;
  v_metodo text;
  v_quando timestamptz;
  v_nome text;
begin
  if not exists (
    select 1 from public.gateway_accounts g
    where g.company_id = p_company and g.webhook_token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
  ) then
    raise exception 'Token do webhook inválido.' using errcode = '42501';
  end if;
  insert into public.gateway_events (company_id, event_id, event, payment_ref)
  values (p_company, p_event_id, p_event, p_payment_ref)
  on conflict do nothing;
  if not found then
    return 'duplicate';
  end if;

  select * into v_ch from public.charges where company_id = p_company and provider = 'asaas' and provider_ref = p_payment_ref for update;
  if v_ch.id is null then
    return 'ignored';
  end if;

  if p_event in ('PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED') then
    if v_ch.status <> 'pending' then
      return 'ignored';
    end if;
    v_pago := coalesce(p_value_cents, v_ch.amount_cents);
    v_quando := least(coalesce((p_paid_on::timestamp + interval '12 hours') at time zone 'America/Sao_Paulo', now()), now());
    update public.charges set status = 'paid', paid_at = v_quando, paid_cents = v_pago where id = v_ch.id;
    -- Baixa no fiado de origem, com a mesma regra do recebimento manual (nunca passa do que falta).
    if v_ch.sale_payment_id is not null then
      select sp.amount_cents - coalesce((select sum(r.amount_cents) from public.receivable_payments r where r.sale_payment_id = sp.id), 0)
      into v_falta
      from public.sale_payments sp join public.sales s on s.id = sp.sale_id
      where sp.id = v_ch.sale_payment_id and s.status <> 'canceled' and sp.paid_at is null;
      if coalesce(v_falta, 0) > 0 then
        v_metodo := case when p_billing = 'BOLETO' then 'boleto' when p_billing in ('CREDIT_CARD', 'DEBIT_CARD') then 'card'
                         when p_billing = 'PIX' then 'pix' else v_ch.method end;
        insert into public.receivable_payments (company_id, sale_payment_id, amount_cents, method, paid_at, created_by, charge_id)
        values (p_company, v_ch.sale_payment_id, least(v_ch.amount_cents, v_falta), v_metodo, v_quando, v_ch.created_by, v_ch.id);
        if least(v_ch.amount_cents, v_falta) = v_falta then
          update public.sale_payments set paid_at = now() where id = v_ch.sale_payment_id;
        end if;
      end if;
    end if;
    select c.name into v_nome from public.customers c where c.id = v_ch.customer_id;
    insert into public.notifications (company_id, kind, dedupe_key, title, ref_id)
    values (p_company, 'charge_paid', 'charge_paid:' || v_ch.id, left('Cobrança nº ' || v_ch.number || ' de ' || coalesce(v_nome, 'cliente') || ' foi paga', 200), v_ch.id)
    on conflict (company_id, dedupe_key) do nothing;
    insert into public.audit_logs (company_id, user_id, action, detail)
    values (p_company, null, 'charge.paid', jsonb_build_object('number', v_ch.number, 'amount_cents', v_pago, 'event', p_event_id));
    return 'paid';
  elsif p_event = 'PAYMENT_DELETED' then
    update public.charges set status = 'canceled', canceled_at = now() where id = v_ch.id and status = 'pending';
    return case when found then 'canceled' else 'ignored' end;
  elsif p_event = 'PAYMENT_REFUNDED' then
    -- O estorno no Asaas não desfaz a baixa no Evo sozinho: fica marcado para o dono conferir.
    update public.charges set status = 'refunded' where id = v_ch.id and status = 'paid';
    insert into public.audit_logs (company_id, user_id, action, detail)
    values (p_company, null, 'charge.refunded', jsonb_build_object('number', v_ch.number, 'event', p_event_id));
    return case when found then 'refunded' else 'ignored' end;
  end if;
  return 'ignored';
end;
$$;
revoke all on function public.charge_apply_event(uuid, text, text, text, text, date, text, bigint) from public, anon, authenticated;
grant execute on function public.charge_apply_event(uuid, text, text, text, text, date, text, bigint) to service_role;

-- Cobrança avulsa (sem fiado de origem) entra no fluxo de caixa: paga, no dia; em aberto, no vencimento.
do $patch$
declare
  v_def text;
  v_novo text;
begin
  v_def := pg_get_functiondef('public.cash_flow(uuid, date, date)'::regprocedure);
  v_novo := regexp_replace(v_def, '\)\s*ev\s+where dia between p_from and p_to and valor <> 0;', '    union all
    -- Cobranças avulsas (as de fiado já entram pelo fiado).
    select case when ch.status = ''paid'' then (ch.paid_at at time zone ''America/Sao_Paulo'')::date else greatest(ch.due_on, v_hoje) end,
           coalesce(ch.paid_cents, ch.amount_cents), ''Cobrança nº '' || ch.number, ch.status = ''pending''
    from public.charges ch
    where ch.company_id = p_company and ch.sale_payment_id is null and ch.status in (''pending'', ''paid'')
  ) ev
  where dia between p_from and p_to and valor <> 0;');
  if v_novo = v_def then
    raise exception 'cash_flow: trecho esperado não encontrado';
  end if;
  execute v_novo;
end;
$patch$;
