-- F4 T6: Conciliação de extrato (OFX e CSV), só na web, só o dono, recurso 'conciliacao' (Deluxe).
-- O arquivo é lido no navegador; só as linhas chegam aqui. O hash da linha é único por empresa: reimportar o mesmo
-- extrato não duplica nada.

create table public.statement_imports (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  file_name text not null check (length(file_name) between 1 and 200),
  source text not null check (source in ('ofx', 'csv')),
  lines_total int not null default 0,
  lines_new int not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index statement_imports_company_idx on public.statement_imports (company_id, created_at desc);

create table public.statement_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  import_id uuid not null references public.statement_imports (id) on delete cascade,
  line_hash text not null check (length(line_hash) between 3 and 40),
  posted_on date not null,
  description text not null check (length(description) between 1 and 300),
  amount_cents bigint not null check (amount_cents <> 0),
  bank_id text check (bank_id is null or length(bank_id) <= 120),
  status text not null default 'pending' check (status in ('pending', 'matched', 'divergent', 'ignored')),
  -- Com o que bateu. 'income' e 'expense' criados a partir da própria linha ("Criar lançamento").
  match_kind text check (match_kind is null or match_kind in ('sale_payment', 'receivable_payment', 'purchase', 'payable', 'expense', 'payroll', 'income')),
  match_id uuid,
  note text check (note is null or length(note) <= 300),
  matched_at timestamptz,
  matched_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, line_hash),
  constraint statement_lines_par check ((status = 'matched') = (match_kind is not null))
);
create index statement_lines_company_idx on public.statement_lines (company_id, posted_on desc);
create index statement_lines_match_idx on public.statement_lines (match_kind, match_id) where match_kind is not null;
create trigger statement_lines_updated_at before update on public.statement_lines for each row execute function public.set_updated_at();

alter table public.statement_imports enable row level security;
alter table public.statement_lines enable row level security;
create policy "statement_imports: dono le" on public.statement_imports for select to authenticated
  using (public.has_role(company_id, 'owner'));
create policy "statement_lines: dono le" on public.statement_lines for select to authenticated
  using (public.has_role(company_id, 'owner'));
-- Escrita só pelas funções abaixo.
revoke all on public.statement_imports, public.statement_lines from anon, authenticated;
grant select on public.statement_imports, public.statement_lines to authenticated;

create or replace function public.statement_guard(p_company uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') or not public.can_write(p_company) then
    raise exception 'Só o dono concilia o extrato.' using errcode = '42501';
  end if;
  if not public.plan_allows(p_company, 'conciliacao') then
    raise exception 'A conciliação faz parte do plano Deluxe.' using errcode = '53400', hint = 'conciliacao';
  end if;
end;
$$;
revoke all on function public.statement_guard(uuid) from public, anon, authenticated;

-- Importa as linhas lidas no navegador: [{hash, date, description, amount_cents, bank_id}].
create or replace function public.import_statement(p_company uuid, p_file_name text, p_source text, p_lines jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_import uuid;
  v_total int;
  v_novas int;
begin
  perform public.statement_guard(p_company);
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'Nenhuma linha para importar.' using errcode = '22023';
  end if;
  v_total := jsonb_array_length(p_lines);
  if v_total > 5000 then
    raise exception 'O extrato tem mais de 5.000 linhas. Exporte um período menor.' using errcode = '22023';
  end if;
  insert into public.statement_imports (company_id, file_name, source, lines_total)
  values (p_company, left(coalesce(nullif(btrim(p_file_name), ''), 'extrato'), 200), p_source, v_total)
  returning id into v_import;

  with novas as (
    insert into public.statement_lines (company_id, import_id, line_hash, posted_on, description, amount_cents, bank_id)
    select p_company, v_import, l ->> 'hash', (l ->> 'date')::date,
           left(coalesce(nullif(btrim(l ->> 'description'), ''), 'Lançamento'), 300),
           (l ->> 'amount_cents')::bigint, nullif(left(l ->> 'bank_id', 120), '')
    from jsonb_array_elements(p_lines) l
    where (l ->> 'amount_cents')::bigint <> 0
    on conflict (company_id, line_hash) do nothing
    returning 1
  )
  select count(*)::int into v_novas from novas;

  update public.statement_imports set lines_new = v_novas where id = v_import;
  perform public.audit_write(p_company, 'statement.import', jsonb_build_object('file', p_file_name, 'total', v_total, 'new', v_novas));
  return jsonb_build_object('import_id', v_import, 'total', v_total, 'new', v_novas, 'skipped', v_total - v_novas);
end;
$$;
revoke all on function public.import_statement(uuid, text, text, jsonb) from public, anon;
grant execute on function public.import_statement(uuid, text, text, jsonb) to authenticated;

-- O que pode bater com o extrato no período (sem o que já foi conciliado). Mesmo sinal do extrato.
-- Dinheiro em espécie não passa pelo banco e fica de fora.
create or replace function public.reconcile_candidates(p_company uuid, p_from date, p_to date)
returns table (kind text, id uuid, label text, on_date date, amount_cents bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.statement_guard(p_company);
  return query
  select * from (
    select 'sale_payment'::text, sp.id, 'Venda nº ' || s.number || coalesce(' · ' || c.name, ''),
           (s.sold_at at time zone 'America/Sao_Paulo')::date, sp.amount_cents
    from public.sale_payments sp join public.sales s on s.id = sp.sale_id left join public.customers c on c.id = s.customer_id
    where sp.company_id = p_company and s.status = 'confirmed' and sp.method in ('pix', 'card')
    union all
    select 'receivable_payment', r.id, 'Fiado recebido · venda nº ' || s.number || coalesce(' · ' || c.name, ''),
           (r.paid_at at time zone 'America/Sao_Paulo')::date, r.amount_cents
    from public.receivable_payments r join public.sale_payments sp on sp.id = r.sale_payment_id
    join public.sales s on s.id = sp.sale_id left join public.customers c on c.id = s.customer_id
    where r.company_id = p_company and r.method in ('pix', 'card')
    union all
    select 'purchase', pu.id, 'Compra nº ' || pu.number || coalesce(' · ' || f.name, ''),
           coalesce((pu.paid_at at time zone 'America/Sao_Paulo')::date, pu.due_date, pu.purchased_at), -pu.total_cents
    from public.purchases pu left join public.suppliers f on f.id = pu.supplier_id
    where pu.company_id = p_company and pu.status <> 'canceled' and pu.total_cents > 0
    union all
    select 'payable', pa.id, pa.description || coalesce(' · ' || pa.supplier, ''),
           coalesce((pa.paid_at at time zone 'America/Sao_Paulo')::date, pa.due_on), -pa.amount_cents
    from public.payables pa where pa.company_id = p_company
    union all
    select 'payroll', pp.id, 'Pagamento da equipe · ' || e.name,
           coalesce((pp.paid_at at time zone 'America/Sao_Paulo')::date, pp.due_date), -pp.total_cents
    from public.payroll_payments pp join public.employees e on e.id = pp.employee_id
    where pp.company_id = p_company and pp.status in ('paid', 'scheduled') and pp.total_cents > 0
    union all
    select 'expense', ex.id, ex.description, ex.starts_on, -ex.amount_cents
    from public.expenses ex where ex.company_id = p_company and ex.active and ex.recurrence = 'none'
  ) c(kind, id, label, on_date, amount_cents)
  where c.on_date between p_from - 10 and p_to + 10
    and not exists (select 1 from public.statement_lines l where l.company_id = p_company and l.match_kind = c.kind and l.match_id = c.id);
end;
$$;
revoke all on function public.reconcile_candidates(uuid, date, date) from public, anon;
grant execute on function public.reconcile_candidates(uuid, date, date) to authenticated;

-- Concilia uma linha com um lançamento do sistema.
create or replace function public.match_statement_line(p_line uuid, p_kind text, p_match uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_l public.statement_lines;
  v_existe boolean;
begin
  select * into v_l from public.statement_lines where id = p_line for update;
  if v_l.id is null then
    raise exception 'Linha não encontrada.' using errcode = '42501';
  end if;
  perform public.statement_guard(v_l.company_id);
  v_existe := case p_kind
    when 'sale_payment' then exists (select 1 from public.sale_payments where id = p_match and company_id = v_l.company_id)
    when 'receivable_payment' then exists (select 1 from public.receivable_payments where id = p_match and company_id = v_l.company_id)
    when 'purchase' then exists (select 1 from public.purchases where id = p_match and company_id = v_l.company_id)
    when 'payable' then exists (select 1 from public.payables where id = p_match and company_id = v_l.company_id)
    when 'payroll' then exists (select 1 from public.payroll_payments where id = p_match and company_id = v_l.company_id)
    when 'expense' then exists (select 1 from public.expenses where id = p_match and company_id = v_l.company_id)
    else false end;
  if not v_existe then
    raise exception 'Lançamento não encontrado.' using errcode = '22023';
  end if;
  if exists (select 1 from public.statement_lines where company_id = v_l.company_id and match_kind = p_kind and match_id = p_match and id <> p_line) then
    raise exception 'Esse lançamento já foi conciliado com outra linha.' using errcode = '22023';
  end if;
  update public.statement_lines
  set status = 'matched', match_kind = p_kind, match_id = p_match, matched_at = now(), matched_by = auth.uid()
  where id = p_line;
end;
$$;
revoke all on function public.match_statement_line(uuid, text, uuid) from public, anon;
grant execute on function public.match_statement_line(uuid, text, uuid) to authenticated;

-- Marca como pendente (desfaz), divergente ou ignorada.
create or replace function public.set_statement_line_status(p_line uuid, p_status text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_l public.statement_lines;
begin
  select * into v_l from public.statement_lines where id = p_line for update;
  if v_l.id is null then
    raise exception 'Linha não encontrada.' using errcode = '42501';
  end if;
  perform public.statement_guard(v_l.company_id);
  if p_status not in ('pending', 'divergent', 'ignored') then
    raise exception 'Situação inválida.' using errcode = '22023';
  end if;
  -- Desfazer um lançamento criado pela própria linha apaga a despesa avulsa criada junto.
  if v_l.match_kind = 'expense' and v_l.note = 'Criado pela conciliação' then
    delete from public.expenses where id = v_l.match_id and company_id = v_l.company_id;
  end if;
  update public.statement_lines
  set status = p_status, match_kind = null, match_id = null, matched_at = null, matched_by = null,
      note = left(nullif(btrim(p_note), ''), 300)
  where id = p_line;
end;
$$;
revoke all on function public.set_statement_line_status(uuid, text, text) from public, anon;
grant execute on function public.set_statement_line_status(uuid, text, text) to authenticated;

-- "Criar lançamento": saída vira despesa avulsa paga; entrada vira receita avulsa (fica na própria linha).
create or replace function public.create_entry_from_line(p_line uuid, p_category text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_l public.statement_lines;
  v_exp uuid;
begin
  select * into v_l from public.statement_lines where id = p_line for update;
  if v_l.id is null then
    raise exception 'Linha não encontrada.' using errcode = '42501';
  end if;
  perform public.statement_guard(v_l.company_id);
  if v_l.status = 'matched' then
    raise exception 'Essa linha já está conciliada.' using errcode = '22023';
  end if;
  if v_l.amount_cents < 0 then
    insert into public.expenses (company_id, description, category, kind, recurrence, amount_cents, starts_on, paid)
    values (v_l.company_id, left(v_l.description, 120), coalesce(nullif(btrim(p_category), ''), 'Outros'), 'variable', 'none',
            -v_l.amount_cents, v_l.posted_on, true)
    returning id into v_exp;
    update public.statement_lines
    set status = 'matched', match_kind = 'expense', match_id = v_exp, matched_at = now(), matched_by = auth.uid(), note = 'Criado pela conciliação'
    where id = p_line;
  else
    update public.statement_lines
    set status = 'matched', match_kind = 'income', match_id = p_line, matched_at = now(), matched_by = auth.uid(),
        note = left(coalesce(nullif(btrim(p_category), ''), 'Receita avulsa'), 300)
    where id = p_line;
  end if;
end;
$$;
revoke all on function public.create_entry_from_line(uuid, text) from public, anon;
grant execute on function public.create_entry_from_line(uuid, text) to authenticated;

-- A receita avulsa criada na conciliação também entra no fluxo de caixa.
do $patch$
declare
  v_def text;
  v_old text;
begin
  v_def := pg_get_functiondef('public.cash_flow(uuid, date, date)'::regprocedure);
  v_old := v_def;
  v_def := regexp_replace(v_def, '\)\s*ev\s+where dia between p_from and p_to and valor <> 0;', '    union all
    -- Receita avulsa criada na conciliação.
    select sl.posted_on, sl.amount_cents, coalesce(sl.note, ''Receita avulsa''), false
    from public.statement_lines sl
    where sl.company_id = p_company and sl.match_kind = ''income''
  ) ev
  where dia between p_from and p_to and valor <> 0;');
  if v_def = v_old then
    raise exception 'cash_flow: trecho esperado não encontrado';
  end if;
  execute v_def;
end;
$patch$;
