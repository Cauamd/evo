-- T2 (correções da vistoria): fiado recebido entra no caixa e os gatilhos do caixa funcionam sem usuário logado.
-- 1) cash_entries.kind ganha 'receivable' (fiado recebido), lançado quando o recebimento é registrado.
-- 2) cash_expected soma o fiado recebido em dinheiro; cancelar a venda estorna também o fiado recebido.
-- 3) Os gatilhos conferem company_modules direto (module_enabled depende de auth.uid(), que não existe no webhook).

alter table public.cash_entries drop constraint cash_entries_kind_check;
alter table public.cash_entries add constraint cash_entries_kind_check
  check (kind in ('sale', 'refund', 'withdrawal', 'deposit', 'receivable'));
alter table public.cash_entries drop constraint cash_entries_sangria_em_dinheiro;
alter table public.cash_entries add constraint cash_entries_sangria_em_dinheiro
  check (kind in ('sale', 'refund', 'receivable') or method = 'cash');

-- Venda recebida entra sozinha no caixa aberto (fiado não é dinheiro recebido).
create or replace function public.cash_on_sale_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session uuid;
begin
  if new.method = 'store_credit' or not exists (
    select 1 from public.company_modules cm where cm.company_id = new.company_id and cm.module_key = 'cash'
  ) then
    return new;
  end if;
  select id into v_session from public.cash_sessions where company_id = new.company_id and closed_at is null;
  if v_session is not null then
    insert into public.cash_entries (company_id, session_id, kind, method, amount_cents, sale_id)
    values (new.company_id, v_session, 'sale', new.method, new.amount_cents, new.sale_id);
  end if;
  return new;
end;
$$;

-- Fiado recebido depois da venda entra no caixa aberto, na forma em que foi recebido.
create or replace function public.cash_on_receivable_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session uuid;
begin
  if not exists (
    select 1 from public.company_modules cm where cm.company_id = new.company_id and cm.module_key = 'cash'
  ) then
    return new;
  end if;
  select id into v_session from public.cash_sessions where company_id = new.company_id and closed_at is null;
  if v_session is not null then
    insert into public.cash_entries (company_id, session_id, kind, method, amount_cents, sale_id)
    select new.company_id, v_session, 'receivable', new.method, new.amount_cents, sp.sale_id
    from public.sale_payments sp where sp.id = new.sale_payment_id;
  end if;
  return new;
end;
$$;
create trigger receivable_payments_cash after insert on public.receivable_payments
  for each row execute function public.cash_on_receivable_payment();

-- Venda cancelada: estorno no caixa aberto, na mesma forma de pagamento (vendas e fiado recebido que entraram no caixa).
create or replace function public.cash_on_sale_cancel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session uuid;
begin
  if not (new.status = 'canceled' and old.status <> 'canceled') or not exists (
    select 1 from public.company_modules cm where cm.company_id = new.company_id and cm.module_key = 'cash'
  ) then
    return new;
  end if;
  select id into v_session from public.cash_sessions where company_id = new.company_id and closed_at is null;
  if v_session is not null then
    insert into public.cash_entries (company_id, session_id, kind, method, amount_cents, sale_id, note)
    select new.company_id, v_session, 'refund', e.method, sum(e.amount_cents), new.id, 'Venda nº ' || new.number || ' cancelada'
    from public.cash_entries e
    where e.sale_id = new.id and e.kind in ('sale', 'receivable')
    group by e.method;
  end if;
  return new;
end;
$$;

revoke all on function public.cash_on_sale_payment(), public.cash_on_receivable_payment(), public.cash_on_sale_cancel()
  from public, anon, authenticated;

-- Dinheiro esperado na gaveta: abertura + dinheiro das vendas e do fiado recebido + suprimentos − sangrias − estornos em dinheiro.
create or replace function public.cash_expected(p_session uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select s.opening_cents + coalesce(sum(case
      when e.method <> 'cash' then 0
      when e.kind in ('sale', 'deposit', 'receivable') then e.amount_cents
      else -e.amount_cents end), 0)::bigint
  from public.cash_sessions s left join public.cash_entries e on e.session_id = s.id
  where s.id = p_session and public.is_member(s.company_id)
  group by s.id;
$$;
