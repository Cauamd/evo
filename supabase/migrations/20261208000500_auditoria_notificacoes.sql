-- F2 T6: registro de auditoria (só o dono lê) e avisos (estoque baixo, fiado vencendo).

-- Auditoria --------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  company_id uuid not null references public.companies (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  action text not null check (length(action) between 3 and 60),
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_company_idx on public.audit_logs (company_id, created_at desc);

alter table public.audit_logs enable row level security;
create policy "audit_logs: dono lê" on public.audit_logs
  for select to authenticated using (public.has_role(company_id, 'owner'));
-- Ninguém grava nem apaga direto: só os gatilhos (security definer).
revoke all on public.audit_logs from public, anon, authenticated;
grant select on public.audit_logs to authenticated;

create or replace function public.audit_write(p_company uuid, p_action text, p_detail jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (company_id, user_id, action, detail) values (p_company, auth.uid(), p_action, p_detail);
$$;
revoke all on function public.audit_write(uuid, text, jsonb) from public, anon, authenticated;

create or replace function public.audit_sale_cancel()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'canceled' and old.status <> 'canceled' then
    perform public.audit_write(new.company_id, 'sale.cancel',
      jsonb_build_object('sale_id', new.id, 'number', new.number, 'total_cents', new.total_cents, 'reason', new.cancel_reason));
  end if;
  return new;
end;
$$;
create trigger audit_sale_cancel after update of status on public.sales
  for each row execute function public.audit_sale_cancel();

create or replace function public.audit_purchase_cancel()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'canceled' and old.status <> 'canceled' then
    perform public.audit_write(new.company_id, 'purchase.cancel',
      jsonb_build_object('purchase_id', new.id, 'number', new.number, 'total_cents', new.total_cents, 'reason', new.cancel_reason));
  end if;
  return new;
end;
$$;
create trigger audit_purchase_cancel after update of status on public.purchases
  for each row execute function public.audit_purchase_cancel();

create or replace function public.audit_stock_adjust()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.audit_write(new.company_id, 'stock.adjust',
    jsonb_build_object('product_id', new.product_id, 'quantity', new.quantity, 'kind', new.kind, 'reason', new.reason, 'note', new.note));
  return new;
end;
$$;
create trigger audit_stock_adjust after insert on public.stock_movements
  for each row when (new.kind in ('adjustment', 'count')) execute function public.audit_stock_adjust();

create or replace function public.audit_product_price()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.price_cents is distinct from old.price_cents or new.cost_cents is distinct from old.cost_cents then
    perform public.audit_write(new.company_id, 'product.price',
      jsonb_build_object('product_id', new.id, 'name', new.name,
        'price_before', old.price_cents, 'price_after', new.price_cents,
        'cost_before', old.cost_cents, 'cost_after', new.cost_cents));
  end if;
  return new;
end;
$$;
create trigger audit_product_price after update of price_cents, cost_cents on public.products
  for each row execute function public.audit_product_price();

create or replace function public.audit_permissions()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.settings -> 'permissions') is distinct from (old.settings -> 'permissions') then
    perform public.audit_write(new.id, 'settings.permissions',
      jsonb_build_object('before', coalesce(old.settings -> 'permissions', '{}'::jsonb), 'after', coalesce(new.settings -> 'permissions', '{}'::jsonb)));
  end if;
  return new;
end;
$$;
create trigger audit_permissions after update of settings on public.companies
  for each row execute function public.audit_permissions();

-- Ligar e desligar módulos. Nos primeiros minutos da empresa é a configuração inicial, não vai para o registro.
create or replace function public.audit_module()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_company uuid := coalesce(new.company_id, old.company_id);
begin
  if exists (select 1 from public.companies c where c.id = v_company and c.created_at < now() - interval '5 minutes') then
    perform public.audit_write(v_company, 'module.toggle',
      jsonb_build_object('module', coalesce(new.module_key, old.module_key), 'enabled', tg_op = 'INSERT'));
  end if;
  return coalesce(new, old);
end;
$$;
create trigger audit_module after insert or delete on public.company_modules
  for each row execute function public.audit_module();

create or replace function public.audit_member()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    perform public.audit_write(old.company_id, 'member.remove', jsonb_build_object('member_user_id', old.user_id, 'role', old.role));
  elsif new.role is distinct from old.role or new.active is distinct from old.active then
    perform public.audit_write(new.company_id, 'member.change',
      jsonb_build_object('member_user_id', new.user_id, 'role_before', old.role, 'role_after', new.role, 'active_before', old.active, 'active_after', new.active));
  end if;
  return coalesce(new, old);
end;
$$;
create trigger audit_member after update or delete on public.company_members
  for each row execute function public.audit_member();

revoke all on function public.audit_sale_cancel(), public.audit_purchase_cancel(), public.audit_stock_adjust(),
  public.audit_product_price(), public.audit_permissions(), public.audit_module(), public.audit_member()
  from public, anon, authenticated;

-- Lista do registro, com o nome de quem fez. Só o dono.
create or replace function public.audit_entries(p_company uuid, p_limit int default 100, p_before bigint default null)
returns table (id bigint, created_at timestamptz, user_id uuid, user_name text, action text, detail jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono vê o registro de alterações.' using errcode = '42501';
  end if;
  return query
  select a.id, a.created_at, a.user_id,
         coalesce(u.raw_user_meta_data ->> 'name', u.email, 'Sistema'),
         a.action, a.detail
  from public.audit_logs a
  left join auth.users u on u.id = a.user_id
  where a.company_id = p_company and (p_before is null or a.id < p_before)
  order by a.id desc
  limit least(greatest(coalesce(p_limit, 100), 1), 200);
end;
$$;
grant execute on function public.audit_entries(uuid, int, bigint) to authenticated;
revoke execute on function public.audit_entries(uuid, int, bigint) from public, anon;

-- Avisos ------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  kind text not null check (kind in ('stock_low', 'receivable_due', 'subscription')),
  dedupe_key text not null,
  title text not null check (length(title) between 1 and 200),
  ref_id uuid,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (company_id, dedupe_key)
);

create index notifications_company_idx on public.notifications (company_id, created_at desc);

alter table public.notifications enable row level security;
create policy "notifications: membros leem" on public.notifications
  for select to authenticated using (public.is_member(company_id));
revoke all on public.notifications from public, anon, authenticated;
grant select on public.notifications to authenticated;

-- Atualiza os avisos de estoque baixo e fiado a vencer (até 3 dias) ou vencido. Chamada pelas telas ao abrir.
-- O que deixou de valer some; o que continua mantém "lido".
create or replace function public.refresh_notifications(p_company uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not public.is_member(p_company) then
    raise exception 'Empresa não encontrada.' using errcode = '42501';
  end if;

  if public.module_enabled(p_company, 'stock') then
    delete from public.notifications n
    where n.company_id = p_company and n.kind = 'stock_low'
      and not exists (
        select 1 from public.products p
        left join public.stock_levels l on l.product_id = p.id
        where p.id = n.ref_id and p.active and p.track_stock and p.min_stock > 0 and coalesce(l.quantity, 0) <= p.min_stock
      );

    insert into public.notifications (company_id, kind, dedupe_key, title, ref_id)
    select p_company, 'stock_low', 'stock_low:' || p.id,
           case when coalesce(l.quantity, 0) <= 0 then p.name || ' acabou'
                else 'Falta pouco: ' || p.name || ' (' || trim(trailing '.' from trim(trailing '0' from coalesce(l.quantity, 0)::text)) || ' em estoque)' end,
           p.id
    from public.products p
    left join public.stock_levels l on l.product_id = p.id
    where p.company_id = p_company and p.active and p.track_stock and p.min_stock > 0 and coalesce(l.quantity, 0) <= p.min_stock
    on conflict (company_id, dedupe_key) do update set title = excluded.title
      where public.notifications.title is distinct from excluded.title;
  else
    delete from public.notifications where company_id = p_company and kind = 'stock_low';
  end if;

  if public.module_enabled(p_company, 'sales') then
    delete from public.notifications n
    where n.company_id = p_company and n.kind = 'receivable_due'
      and not exists (
        select 1 from public.sale_payments pay
        join public.sales s on s.id = pay.sale_id and s.status = 'confirmed'
        where pay.id = n.ref_id and pay.method = 'store_credit' and pay.paid_at is null and pay.due_date <= v_hoje + 3
      );

    insert into public.notifications (company_id, kind, dedupe_key, title, ref_id)
    select p_company, 'receivable_due', 'receivable_due:' || pay.id,
           'Fiado de ' || coalesce(split_part(c.name, ' ', 1), 'cliente') || ', R$ '
             || replace(to_char((pay.amount_cents - coalesce(r.recebido, 0)) / 100.0, 'FM999999990.00'), '.', ',')
             || case when pay.due_date < v_hoje then ' venceu há ' || (v_hoje - pay.due_date) || case when v_hoje - pay.due_date = 1 then ' dia' else ' dias' end
                     when pay.due_date = v_hoje then ' vence hoje'
                     else ' vence em ' || (pay.due_date - v_hoje) || case when pay.due_date - v_hoje = 1 then ' dia' else ' dias' end end,
           pay.id
    from public.sale_payments pay
    join public.sales s on s.id = pay.sale_id and s.status = 'confirmed'
    left join public.customers c on c.id = s.customer_id
    left join lateral (select sum(rp.amount_cents) as recebido from public.receivable_payments rp where rp.sale_payment_id = pay.id) r on true
    where pay.company_id = p_company and pay.method = 'store_credit' and pay.paid_at is null and pay.due_date <= v_hoje + 3
    on conflict (company_id, dedupe_key) do update set title = excluded.title
      where public.notifications.title is distinct from excluded.title;
  else
    delete from public.notifications where company_id = p_company and kind = 'receivable_due';
  end if;
end;
$$;

-- Marca como lidos (todos, se não vier lista).
create or replace function public.mark_notifications_read(p_company uuid, p_ids uuid[] default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_member(p_company) then
    raise exception 'Empresa não encontrada.' using errcode = '42501';
  end if;
  update public.notifications set read_at = now()
  where company_id = p_company and read_at is null and (p_ids is null or id = any (p_ids));
end;
$$;

grant execute on function public.refresh_notifications(uuid) to authenticated;
grant execute on function public.mark_notifications_read(uuid, uuid[]) to authenticated;
revoke execute on function public.refresh_notifications(uuid) from public, anon;
revoke execute on function public.mark_notifications_read(uuid, uuid[]) from public, anon;
