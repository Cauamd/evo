-- F3 T5: excluir avisos do sino (um, todos) com desfazer.
-- Um aviso dispensado volta sozinho se o texto mudar (ex.: o saldo de estoque mudou de novo).

alter table public.notifications add column dismissed_at timestamptz;

create or replace function public.notifications_reopen_on_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.title is distinct from old.title then
    new.dismissed_at := null;
    new.read_at := null;
  end if;
  return new;
end;
$$;
create trigger notifications_reopen before update on public.notifications
  for each row execute function public.notifications_reopen_on_change();

-- Dispensa (todos, se não vier lista).
create or replace function public.dismiss_notifications(p_company uuid, p_ids uuid[] default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_member(p_company) then
    raise exception 'Empresa não encontrada.' using errcode = '42501';
  end if;
  update public.notifications set dismissed_at = now(), read_at = coalesce(read_at, now())
  where company_id = p_company and dismissed_at is null and (p_ids is null or id = any (p_ids));
end;
$$;

-- Desfazer.
create or replace function public.restore_notifications(p_company uuid, p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_member(p_company) then
    raise exception 'Empresa não encontrada.' using errcode = '42501';
  end if;
  update public.notifications set dismissed_at = null
  where company_id = p_company and id = any (p_ids);
end;
$$;

revoke all on function public.dismiss_notifications(uuid, uuid[]), public.restore_notifications(uuid, uuid[]) from public, anon;
grant execute on function public.dismiss_notifications(uuid, uuid[]), public.restore_notifications(uuid, uuid[]) to authenticated;
