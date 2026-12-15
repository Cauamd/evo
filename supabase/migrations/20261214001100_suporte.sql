-- F4 T12: suporte e implantação pelo /admin (ADR 0032).
-- Chamados com prazo em horas úteis (seg a sex, 9h às 18h, America/Sao_Paulo) conforme o plano:
-- 2h no Deluxe (suporte prioritário), 8h no Completo, 24h no Pro, sem prazo garantido no Essencial.
-- O pedido de treinamento de 1h (Deluxe, recurso 'implantacao') é confirmado pelo /admin.
-- A resposta chega pelo sino; o e-mail depende do Resend (pendente).

-- ---------------------------------------------------------------------------
-- Horas úteis
-- ---------------------------------------------------------------------------

create or replace function public.add_business_hours(p_from timestamptz, p_hours int)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
declare
  d timestamp := p_from at time zone 'America/Sao_Paulo';
  v_left numeric := greatest(coalesce(p_hours, 0), 0) * 60;
  v_end timestamp;
  v_avail numeric;
begin
  loop
    -- próximo instante em horário comercial
    loop
      if extract(isodow from d) < 6 then
        if d::time < time '09:00' then
          d := date_trunc('day', d) + interval '9 hours';
          exit;
        elsif d::time < time '18:00' then
          exit;
        end if;
      end if;
      d := date_trunc('day', d) + interval '1 day 9 hours';
    end loop;
    v_end := date_trunc('day', d) + interval '18 hours';
    v_avail := extract(epoch from v_end - d) / 60;
    if v_left <= v_avail then
      return (d + make_interval(secs => v_left * 60)) at time zone 'America/Sao_Paulo';
    end if;
    v_left := v_left - v_avail;
    d := v_end;
  end loop;
end;
$$;

-- Horas de prazo do plano atual (null = sem prazo garantido).
create or replace function public.support_response_hours(p_company uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select case public.current_plan(p_company) when 'deluxe' then 2 when 'completo' then 8 when 'pro' then 24 else null end;
$$;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  number int not null,
  subject text not null check (length(btrim(subject)) between 3 and 120),
  description text not null check (length(btrim(description)) between 10 and 4000),
  attachment_path text check (attachment_path is null or attachment_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,120}$'),
  response_hours int check (response_hours is null or response_hours > 0),
  due_at timestamptz,
  status text not null default 'open' check (status in ('open', 'answered', 'resolved')),
  last_reply_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  unique (company_id, number)
);
create index support_tickets_company_idx on public.support_tickets (company_id, created_at desc);
create index support_tickets_queue_idx on public.support_tickets (status, due_at nulls last) where status <> 'resolved';
create trigger support_tickets_updated_at before update on public.support_tickets
  for each row execute function public.set_updated_at();

create table public.support_replies (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  author text not null check (author in ('customer', 'evo')),
  author_id uuid references auth.users (id) on delete set null,
  body text not null check (length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index support_replies_company_idx on public.support_replies (company_id);
create index support_replies_ticket_idx on public.support_replies (ticket_id, created_at);

create table public.training_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  preferred_date date not null,
  preferred_time time not null check (preferred_time between time '09:00' and time '17:00'),
  notes text check (notes is null or length(notes) <= 500),
  status text not null default 'requested' check (status in ('requested', 'confirmed', 'done', 'canceled')),
  scheduled_at timestamptz,
  admin_note text check (admin_note is null or length(admin_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index training_requests_company_idx on public.training_requests (company_id, created_at desc);
create trigger training_requests_updated_at before update on public.training_requests
  for each row execute function public.set_updated_at();

-- Leitura: o dono vê tudo da empresa; o funcionário, só os chamados que abriu. Escrita só pelas funções.
alter table public.support_tickets enable row level security;
alter table public.support_replies enable row level security;
alter table public.training_requests enable row level security;

create policy "support_tickets: dono ou quem abriu" on public.support_tickets
  for select to authenticated
  using (public.has_role(company_id, 'owner') or (public.is_member(company_id) and created_by = auth.uid()));
create policy "support_replies: quem vê o chamado" on public.support_replies
  for select to authenticated
  using (exists (select 1 from public.support_tickets t where t.id = ticket_id
                 and (public.has_role(t.company_id, 'owner') or (public.is_member(t.company_id) and t.created_by = auth.uid()))));
create policy "training_requests: dono" on public.training_requests
  for select to authenticated
  using (public.has_role(company_id, 'owner'));

revoke insert, update, delete on public.support_tickets, public.support_replies, public.training_requests from anon, authenticated;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('stock_low', 'receivable_due', 'subscription', 'birthday', 'customer_idle', 'charge_paid', 'reminder_due', 'site_lead',
                  'support_reply', 'training'));

alter table public.admin_access_logs drop constraint admin_access_logs_action_check;
alter table public.admin_access_logs add constraint admin_access_logs_action_check
  check (action in ('list_companies', 'view_company', 'set_module', 'set_subscription',
                    'support_list', 'support_view', 'support_reply', 'support_resolve', 'training_update'));

-- Anexos: bucket privado; a pasta é a empresa. Quem é da empresa envia; dono, quem abriu e a equipe do Evo leem.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('support-files', 'support-files', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain'])
on conflict (id) do nothing;

create policy "support-files: membro envia" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'support-files' and public.is_member(public.storage_company(name)));
create policy "support-files: dono, autor ou equipe Evo leem" on storage.objects
  for select to authenticated
  using (bucket_id = 'support-files'
         and (public.is_evo_admin() or public.has_role(public.storage_company(name), 'owner') or owner_id = auth.uid()::text));

-- ---------------------------------------------------------------------------
-- Cliente
-- ---------------------------------------------------------------------------

create or replace function public.open_support_ticket(p_company uuid, p_subject text, p_description text, p_attachment text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_num int;
  v_hours int;
  v_att text := nullif(btrim(coalesce(p_attachment, '')), '');
begin
  if auth.uid() is null or not public.is_member(p_company) then
    raise exception 'Você não faz parte desta empresa.' using errcode = '42501';
  end if;
  if (select count(*) from public.support_tickets where company_id = p_company and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Muitos chamados hoje. Responda num chamado aberto ou tente amanhã.' using errcode = '53400';
  end if;
  if v_att is not null and split_part(v_att, '/', 1) <> p_company::text then
    raise exception 'Anexo inválido.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_company::text, 12));
  select coalesce(max(number), 0) + 1 into v_num from public.support_tickets where company_id = p_company;
  v_hours := public.support_response_hours(p_company);
  insert into public.support_tickets (company_id, number, subject, description, attachment_path, response_hours, due_at)
  values (p_company, v_num, btrim(p_subject), btrim(p_description), v_att, v_hours,
          case when v_hours is null then null else public.add_business_hours(now(), v_hours) end)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'number', v_num);
end;
$$;

-- Quem vê o chamado responde; a resposta reabre o chamado.
create or replace function public.reply_support_ticket(p_ticket uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.support_tickets;
begin
  select * into t from public.support_tickets where id = p_ticket;
  if not found or auth.uid() is null
     or not (public.has_role(t.company_id, 'owner') or (public.is_member(t.company_id) and t.created_by = auth.uid())) then
    raise exception 'Chamado não encontrado.' using errcode = 'P0002';
  end if;
  insert into public.support_replies (company_id, ticket_id, author, author_id, body)
  values (t.company_id, t.id, 'customer', auth.uid(), btrim(p_body));
  update public.support_tickets set status = 'open', resolved_at = null, last_reply_at = now() where id = t.id;
end;
$$;

create or replace function public.resolve_support_ticket(p_ticket uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.support_tickets;
begin
  select * into t from public.support_tickets where id = p_ticket;
  if not found or auth.uid() is null
     or not (public.has_role(t.company_id, 'owner') or (public.is_member(t.company_id) and t.created_by = auth.uid())) then
    raise exception 'Chamado não encontrado.' using errcode = 'P0002';
  end if;
  update public.support_tickets set status = 'resolved', resolved_at = now() where id = t.id;
end;
$$;

-- Pedido do treinamento de 1h (Deluxe). Um pedido em aberto por vez.
create or replace function public.request_training(p_company uuid, p_date date, p_time time, p_notes text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono pede o treinamento.' using errcode = '42501';
  end if;
  if not public.plan_allows(p_company, 'implantacao') then
    raise exception 'A implantação com treinamento faz parte do plano Deluxe.' using errcode = '53400', hint = 'implantacao';
  end if;
  if p_date <= v_today or p_date > v_today + 60 or extract(isodow from p_date) > 5 then
    raise exception 'Escolha um dia útil a partir de amanhã, em até 60 dias.' using errcode = '22023';
  end if;
  if p_time < time '09:00' or p_time > time '17:00' then
    raise exception 'Escolha um horário entre 9h e 17h.' using errcode = '22023';
  end if;
  if exists (select 1 from public.training_requests where company_id = p_company and status in ('requested', 'confirmed')) then
    raise exception 'Já existe um treinamento pedido. Fale com o suporte para mudar o horário.' using errcode = '23505';
  end if;
  insert into public.training_requests (company_id, preferred_date, preferred_time, notes)
  values (p_company, p_date, p_time, nullif(btrim(coalesce(p_notes, '')), ''))
  returning id into v_id;
  return v_id;
end;
$$;

-- Passos da implantação que se marcam sozinhos pelo que já existe no sistema.
create or replace function public.implantation_status(p_company uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c public.companies;
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono vê a implantação.' using errcode = '42501';
  end if;
  select * into c from public.companies where id = p_company;
  return jsonb_build_object(
    'dados', c.document is not null and c.phone is not null,
    'planilha', exists (select 1 from public.products where company_id = p_company)
                or exists (select 1 from public.customers where company_id = p_company),
    'equipe', (select count(*) from public.company_members where company_id = p_company) > 1,
    'marca', c.logo_url is not null or c.brand <> '{}'::jsonb,
    'cobranca', exists (select 1 from public.gateway_accounts where company_id = p_company),
    'site', exists (select 1 from public.sites where company_id = p_company and published),
    'treinamento', exists (select 1 from public.training_requests where company_id = p_company and status in ('confirmed', 'done'))
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- /admin (equipe do Evo, sempre registrado)
-- ---------------------------------------------------------------------------

create or replace function public.admin_support_queue(p_status text default 'pending')
returns table (id uuid, company_id uuid, company_name text, plan text, number int, subject text, status text,
               due_at timestamptz, created_at timestamptz, last_reply_at timestamptz, replies int)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_evo_admin();
  perform public.log_admin_access(null, 'support_list', jsonb_build_object('status', p_status));
  return query
  select t.id, t.company_id, c.name, public.current_plan(t.company_id), t.number, t.subject, t.status,
         t.due_at, t.created_at, t.last_reply_at, (select count(*)::int from public.support_replies r where r.ticket_id = t.id)
  from public.support_tickets t
  join public.companies c on c.id = t.company_id
  where case p_status when 'pending' then t.status = 'open' when 'all' then true else t.status = p_status end
  order by t.due_at nulls last, t.created_at
  limit 300;
end;
$$;

create or replace function public.admin_support_ticket(p_ticket uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.support_tickets;
begin
  perform public.require_evo_admin();
  select * into t from public.support_tickets where id = p_ticket;
  if not found then
    raise exception 'Chamado não encontrado.' using errcode = 'P0002';
  end if;
  perform public.log_admin_access(t.company_id, 'support_view', jsonb_build_object('ticket', t.number));
  return to_jsonb(t) || jsonb_build_object(
    'company_name', (select name from public.companies where id = t.company_id),
    'plan', public.current_plan(t.company_id),
    'author_email', (select email from auth.users where id = t.created_by),
    'replies', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'author', r.author, 'body', r.body, 'created_at', r.created_at) order by r.created_at)
                         from public.support_replies r where r.ticket_id = t.id), '[]'::jsonb));
end;
$$;

create or replace function public.admin_reply_ticket(p_ticket uuid, p_body text, p_resolve boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.support_tickets;
begin
  perform public.require_evo_admin();
  select * into t from public.support_tickets where id = p_ticket;
  if not found then
    raise exception 'Chamado não encontrado.' using errcode = 'P0002';
  end if;
  insert into public.support_replies (company_id, ticket_id, author, author_id, body)
  values (t.company_id, t.id, 'evo', auth.uid(), btrim(p_body));
  update public.support_tickets
    set status = case when p_resolve then 'resolved' else 'answered' end,
        resolved_at = case when p_resolve then now() else null end,
        last_reply_at = now()
  where id = t.id;
  insert into public.notifications (company_id, kind, dedupe_key, title, ref_id)
  values (t.company_id, 'support_reply', 'support_reply:' || gen_random_uuid(), 'O suporte respondeu o chamado nº ' || t.number, t.id)
  on conflict do nothing;
  perform public.log_admin_access(t.company_id, 'support_reply', jsonb_build_object('ticket', t.number, 'resolve', p_resolve));
end;
$$;

create or replace function public.admin_resolve_ticket(p_ticket uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.support_tickets;
begin
  perform public.require_evo_admin();
  update public.support_tickets set status = 'resolved', resolved_at = now() where id = p_ticket returning * into t;
  if not found then
    raise exception 'Chamado não encontrado.' using errcode = 'P0002';
  end if;
  perform public.log_admin_access(t.company_id, 'support_resolve', jsonb_build_object('ticket', t.number));
end;
$$;

create or replace function public.admin_training_requests()
returns table (id uuid, company_id uuid, company_name text, owner_email text, preferred_date date, preferred_time time,
               notes text, status text, scheduled_at timestamptz, admin_note text, created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_evo_admin();
  perform public.log_admin_access(null, 'support_list', jsonb_build_object('training', true));
  return query
  select r.id, r.company_id, c.name, u.email::text, r.preferred_date, r.preferred_time, r.notes, r.status, r.scheduled_at, r.admin_note, r.created_at
  from public.training_requests r
  join public.companies c on c.id = r.company_id
  left join public.company_members m on m.company_id = r.company_id and m.role = 'owner'
  left join auth.users u on u.id = m.user_id
  order by case r.status when 'requested' then 0 when 'confirmed' then 1 else 2 end, r.preferred_date
  limit 300;
end;
$$;

create or replace function public.admin_set_training(p_id uuid, p_status text, p_scheduled_at timestamptz default null, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.training_requests;
begin
  perform public.require_evo_admin();
  if p_status not in ('confirmed', 'done', 'canceled') then
    raise exception 'Situação inválida.' using errcode = '22023';
  end if;
  if p_status = 'confirmed' and p_scheduled_at is null then
    raise exception 'Informe o dia e o horário confirmados.' using errcode = '22023';
  end if;
  update public.training_requests
    set status = p_status,
        scheduled_at = coalesce(p_scheduled_at, scheduled_at),
        admin_note = coalesce(nullif(btrim(coalesce(p_note, '')), ''), admin_note)
  where id = p_id
  returning * into r;
  if not found then
    raise exception 'Pedido não encontrado.' using errcode = 'P0002';
  end if;
  if p_status in ('confirmed', 'canceled') then
    insert into public.notifications (company_id, kind, dedupe_key, title, ref_id)
    values (r.company_id, 'training', 'training:' || r.id || ':' || p_status || ':' || extract(epoch from now())::bigint,
            case p_status
              when 'confirmed' then 'Treinamento confirmado para ' || to_char(r.scheduled_at at time zone 'America/Sao_Paulo', 'DD/MM/YYYY "às" HH24:MI')
              else 'O treinamento pedido foi cancelado. Fale com o suporte para remarcar.' end,
            r.id)
    on conflict do nothing;
  end if;
  perform public.log_admin_access(r.company_id, 'training_update', jsonb_build_object('status', p_status));
end;
$$;

revoke all on function public.add_business_hours(timestamptz, int) from public, anon;
revoke all on function public.support_response_hours(uuid) from public, anon;
revoke all on function public.open_support_ticket(uuid, text, text, text) from public, anon;
revoke all on function public.reply_support_ticket(uuid, text) from public, anon;
revoke all on function public.resolve_support_ticket(uuid) from public, anon;
revoke all on function public.request_training(uuid, date, time, text) from public, anon;
revoke all on function public.implantation_status(uuid) from public, anon;
revoke all on function public.admin_support_queue(text) from public, anon;
revoke all on function public.admin_support_ticket(uuid) from public, anon;
revoke all on function public.admin_reply_ticket(uuid, text, boolean) from public, anon;
revoke all on function public.admin_resolve_ticket(uuid) from public, anon;
revoke all on function public.admin_training_requests() from public, anon;
revoke all on function public.admin_set_training(uuid, text, timestamptz, text) from public, anon;
grant execute on function public.add_business_hours(timestamptz, int), public.support_response_hours(uuid),
  public.open_support_ticket(uuid, text, text, text), public.reply_support_ticket(uuid, text), public.resolve_support_ticket(uuid),
  public.request_training(uuid, date, time, text), public.implantation_status(uuid),
  public.admin_support_queue(text), public.admin_support_ticket(uuid), public.admin_reply_ticket(uuid, text, boolean),
  public.admin_resolve_ticket(uuid), public.admin_training_requests(), public.admin_set_training(uuid, text, timestamptz, text)
  to authenticated;
