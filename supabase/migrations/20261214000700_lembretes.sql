-- F4 T8: Lembretes de cobrança pela fila com wa.me (ADR 0028). Recurso 'lembretes-whatsapp' (Deluxe).
-- O Evo monta a fila (cobranças em aberto e fiados sem cobrança), um pg_cron avisa no sino na hora marcada e a pessoa
-- toca para abrir o WhatsApp com a mensagem pronta. Nada é enviado sozinho.

alter table public.customers add column reminders_paused boolean not null default false;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('stock_low', 'receivable_due', 'subscription', 'birthday', 'customer_idle', 'charge_paid', 'reminder_due'));

create table public.reminder_queue (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  -- 'charge:<id>' ou 'fiado:<sale_payment_id>'
  source_key text not null,
  charge_id uuid references public.charges (id) on delete cascade,
  sale_payment_id uuid references public.sale_payments (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  kind text not null check (kind in ('before', 'due', 'after')),
  due_on date not null,
  scheduled_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'skipped', 'canceled')),
  notified_at timestamptz,
  sent_at timestamptz,
  sent_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, source_key, kind, due_on),
  constraint reminder_queue_origem check ((charge_id is null) <> (sale_payment_id is null))
);
create index reminder_queue_company_idx on public.reminder_queue (company_id, status, scheduled_at);
create trigger reminder_queue_updated_at before update on public.reminder_queue for each row execute function public.set_updated_at();
alter table public.reminder_queue enable row level security;
create policy "reminder_queue: quem cuida de vendas, caixa ou clientes lê" on public.reminder_queue for select to authenticated
  using (public.is_member(company_id) and public.can_screen_any(company_id, array['sales', 'cash', 'customers'], 'view'));
revoke all on public.reminder_queue from anon, authenticated;
grant select on public.reminder_queue to authenticated;

-- Regras e modelos (settings.reminders). Sem nada salvo, valem os padrões (iguais a DEFAULT_REMINDER_SETTINGS no core).
create or replace function public.reminder_settings(p_company uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'enabled', true, 'days_before', 2, 'on_due', true, 'days_after', 3, 'send_at', '09:00'
  ) || coalesce((select c.settings -> 'reminders' from public.companies c where c.id = p_company), '{}'::jsonb);
$$;
revoke all on function public.reminder_settings(uuid) from public, anon, authenticated;

create or replace function public.set_reminder_settings(p_company uuid, p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t text;
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') or not public.can_write(p_company) then
    raise exception 'Só o dono muda as regras dos lembretes.' using errcode = '42501';
  end if;
  if not public.plan_allows(p_company, 'lembretes-whatsapp') then
    raise exception 'Os lembretes de cobrança fazem parte do plano Deluxe.' using errcode = '53400', hint = 'lembretes-whatsapp';
  end if;
  if jsonb_typeof(p -> 'enabled') <> 'boolean' or jsonb_typeof(p -> 'on_due') <> 'boolean'
     or jsonb_typeof(p -> 'days_before') <> 'number' or (p ->> 'days_before')::int not between 0 and 30
     or jsonb_typeof(p -> 'days_after') <> 'number' or (p ->> 'days_after')::int not between 0 and 60
     or coalesce(p ->> 'send_at', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    raise exception 'Confira as regras: dias entre 0 e 30 (antes) ou 60 (depois) e horário como 09:00.' using errcode = '22023';
  end if;
  foreach v_t in array array['before', 'due', 'after'] loop
    if p -> 'templates' ? v_t and (jsonb_typeof(p -> 'templates' -> v_t) <> 'string' or length(p -> 'templates' ->> v_t) not between 10 and 600) then
      raise exception 'Cada mensagem precisa ter de 10 a 600 caracteres.' using errcode = '22023';
    end if;
  end loop;
  update public.companies c
  set settings = c.settings || jsonb_build_object('reminders', jsonb_build_object(
    'enabled', (p ->> 'enabled')::boolean, 'days_before', (p ->> 'days_before')::int, 'on_due', (p ->> 'on_due')::boolean,
    'days_after', (p ->> 'days_after')::int, 'send_at', p ->> 'send_at',
    'templates', coalesce(p -> 'templates', '{}'::jsonb)))
  where c.id = p_company;
  -- As regras mudaram: o que ainda não foi enviado é refeito.
  delete from public.reminder_queue q where q.company_id = p_company and q.status = 'pending';
  perform public.refresh_reminders(p_company);
end;
$$;

-- O que a fila deveria ter agora: cobranças em aberto e fiados sem cobrança, de clientes não pausados, pelas regras.
-- Lembretes de mais de 7 dias atrás não entram (o fiado antigo continua em A receber).
create or replace function public.reminders_wanted(p_company uuid)
returns table (source_key text, charge_id uuid, sale_payment_id uuid, customer_id uuid, kind text, due_on date, scheduled_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with r as (select public.reminder_settings(p_company) as v)
  select o.source_key, o.charge_id, o.sale_payment_id, o.customer_id, k.kind, o.due_on,
         ((o.due_on + k.offset_days)::timestamp + (r.v ->> 'send_at')::time) at time zone 'America/Sao_Paulo'
  from r
  cross join (
    select 'charge:' || ch.id as source_key, ch.id as charge_id, null::uuid as sale_payment_id, ch.customer_id, ch.due_on
    from public.charges ch
    where ch.company_id = p_company and ch.status = 'pending'
    union all
    select 'fiado:' || sp.id, null, sp.id, s.customer_id, sp.due_date
    from public.sale_payments sp join public.sales s on s.id = sp.sale_id
    where sp.company_id = p_company and sp.method = 'store_credit' and sp.paid_at is null and s.status = 'confirmed'
      and s.customer_id is not null and sp.due_date is not null
      and not exists (select 1 from public.charges ch where ch.sale_payment_id = sp.id and ch.status = 'pending')
  ) o
  join public.customers c on c.id = o.customer_id and not c.reminders_paused and c.active
  cross join lateral (
    select 'before'::text as kind, -((r.v ->> 'days_before')::int) as offset_days where (r.v ->> 'days_before')::int > 0
    union all select 'due', 0 where (r.v ->> 'on_due')::boolean
    union all select 'after', (r.v ->> 'days_after')::int where (r.v ->> 'days_after')::int > 0
  ) k
  where (r.v ->> 'enabled')::boolean and public.plan_allows(p_company, 'lembretes-whatsapp')
    and ((o.due_on + k.offset_days)::timestamp + (r.v ->> 'send_at')::time) at time zone 'America/Sao_Paulo' >= now() - interval '7 days';
$$;
revoke all on function public.reminders_wanted(uuid) from public, anon, authenticated;

-- Refaz a fila: cria o que falta e cancela o que não vale mais (pago, cancelado, cliente pausado, regra desligada).
create or replace function public.refresh_reminders(p_company uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reminder_queue q set status = 'canceled'
  where q.company_id = p_company and q.status = 'pending'
    and not exists (select 1 from public.reminders_wanted(p_company) d where d.source_key = q.source_key and d.kind = q.kind and d.due_on = q.due_on);

  insert into public.reminder_queue (company_id, source_key, charge_id, sale_payment_id, customer_id, kind, due_on, scheduled_at)
  select p_company, d.source_key, d.charge_id, d.sale_payment_id, d.customer_id, d.kind, d.due_on, d.scheduled_at
  from public.reminders_wanted(p_company) d
  on conflict (company_id, source_key, kind, due_on) do update
    set scheduled_at = excluded.scheduled_at,
        status = case when public.reminder_queue.status = 'canceled' then 'pending' else public.reminder_queue.status end
    where public.reminder_queue.status not in ('sent', 'skipped');
end;
$$;
revoke all on function public.refresh_reminders(uuid) from public, anon, authenticated;
revoke all on function public.set_reminder_settings(uuid, jsonb) from public, anon;
grant execute on function public.set_reminder_settings(uuid, jsonb) to authenticated;

-- Fila de hoje (o que já passou da hora e ainda não foi enviado, e o que foi enviado hoje), com o que a mensagem precisa.
create or replace function public.reminders_today(p_company uuid)
returns table (
  id uuid, kind text, scheduled_at timestamptz, status text, sent_at timestamptz, due_on date,
  customer_id uuid, customer_name text, customer_phone text, amount_cents bigint, link text, charge_number int, sale_number int
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fim timestamptz := (((now() at time zone 'America/Sao_Paulo')::date + 1)::timestamp) at time zone 'America/Sao_Paulo';
  v_ini timestamptz := (((now() at time zone 'America/Sao_Paulo')::date)::timestamp) at time zone 'America/Sao_Paulo';
begin
  if not public.is_member(p_company) or not public.can_screen_any(p_company, array['sales', 'cash', 'customers'], 'view') then
    raise exception 'Seu acesso não libera os lembretes. Peça ao dono.' using errcode = '42501';
  end if;
  if not public.plan_allows(p_company, 'lembretes-whatsapp') then
    raise exception 'Os lembretes de cobrança fazem parte do plano Deluxe.' using errcode = '53400', hint = 'lembretes-whatsapp';
  end if;
  perform public.refresh_reminders(p_company);
  return query
  select q.id, q.kind, q.scheduled_at, q.status, q.sent_at, q.due_on, c.id, c.name, c.phone,
         (case when q.charge_id is not null then ch.amount_cents
              else sp.amount_cents - coalesce((select sum(r.amount_cents) from public.receivable_payments r where r.sale_payment_id = sp.id), 0) end)::bigint,
         ch.link, ch.number::int, s.number::int
  from public.reminder_queue q
  join public.customers c on c.id = q.customer_id
  left join public.charges ch on ch.id = q.charge_id
  left join public.sale_payments sp on sp.id = q.sale_payment_id
  left join public.sales s on s.id = sp.sale_id
  where q.company_id = p_company
    and ((q.status = 'pending' and q.scheduled_at < v_fim) or (q.status = 'sent' and q.sent_at >= v_ini))
  order by q.status, q.scheduled_at;
end;
$$;
revoke all on function public.reminders_today(uuid) from public, anon;
grant execute on function public.reminders_today(uuid) to authenticated;

-- Marcar como enviado (ao abrir o WhatsApp), pular (não volta) ou voltar para a fila.
create or replace function public.set_reminder_status(p_reminder uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q public.reminder_queue;
begin
  select * into v_q from public.reminder_queue where id = p_reminder for update;
  if v_q.id is null or not public.is_member(v_q.company_id) or not public.can_write(v_q.company_id)
     or not public.can_screen_any(v_q.company_id, array['sales', 'cash', 'customers'], 'edit') then
    raise exception 'Seu acesso não libera os lembretes. Peça ao dono.' using errcode = '42501';
  end if;
  if p_status not in ('sent', 'skipped', 'pending') then
    raise exception 'Situação inválida.' using errcode = '22023';
  end if;
  update public.reminder_queue
  set status = p_status,
      sent_at = case when p_status = 'sent' then now() else null end,
      sent_by = case when p_status = 'sent' then auth.uid() else null end
  where id = p_reminder;
end;
$$;
revoke all on function public.set_reminder_status(uuid, text) from public, anon;
grant execute on function public.set_reminder_status(uuid, text) to authenticated;

-- Pausar os lembretes de um cliente (some da fila na hora).
create or replace function public.set_customer_reminders_paused(p_customer uuid, p_paused boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid;
begin
  select company_id into v_company from public.customers where id = p_customer;
  if v_company is null or not public.is_member(v_company) or not public.can_write(v_company)
     or not public.can_screen(v_company, 'customers', 'edit') then
    raise exception 'Seu acesso não libera editar clientes. Peça ao dono.' using errcode = '42501';
  end if;
  update public.customers set reminders_paused = coalesce(p_paused, false) where id = p_customer;
  if p_paused then
    update public.reminder_queue set status = 'canceled' where customer_id = p_customer and status = 'pending';
  end if;
end;
$$;
revoke all on function public.set_customer_reminders_paused(uuid, boolean) from public, anon;
grant execute on function public.set_customer_reminders_paused(uuid, boolean) to authenticated;

-- A cada 15 minutos: refaz as filas e avisa no sino quem tem lembrete para mandar (um aviso por dia).
create or replace function public.reminders_tick()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_c uuid;
  v_n int;
  v_total int := 0;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  for v_c in
    select c.id from public.companies c
    where c.deletion_scheduled_for is null and public.plan_allows(c.id, 'lembretes-whatsapp')
      and exists (select 1 from public.company_modules m where m.company_id = c.id and m.module_key = 'sales')
  loop
    perform public.refresh_reminders(v_c);
    with novos as (
      update public.reminder_queue q set notified_at = now()
      where q.company_id = v_c and q.status = 'pending' and q.notified_at is null and q.scheduled_at <= now()
      returning 1
    )
    select count(*)::int into v_n from novos;
    if v_n > 0 then
      select count(*)::int into v_n from public.reminder_queue q
      where q.company_id = v_c and q.status = 'pending' and q.scheduled_at <= now();
      insert into public.notifications (company_id, kind, dedupe_key, title)
      values (v_c, 'reminder_due', 'reminders:' || v_hoje,
              v_n || case when v_n = 1 then ' lembrete de cobrança para mandar hoje' else ' lembretes de cobrança para mandar hoje' end)
      on conflict (company_id, dedupe_key) do update set title = excluded.title, read_at = null;
      v_total := v_total + v_n;
    end if;
  end loop;
  return v_total;
end;
$$;
revoke all on function public.reminders_tick() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('evo-reminders', '*/15 * * * *', 'select public.reminders_tick()');
  else
    raise notice 'pg_cron indisponível: agende public.reminders_tick() por fora.';
  end if;
end $$;
