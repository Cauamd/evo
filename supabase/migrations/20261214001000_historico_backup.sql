-- F4 T11: histórico de alterações e backup (Deluxe, recurso 'backup-diario'). ADR 0031.
-- 1. Gatilhos gravam antes e depois de produtos, preços, estoque (movimentos manuais), clientes e vendas.
-- 2. O dono volta um campo (ou a alteração inteira) de produto e cliente.
-- 3. Retenção escolhida pelo dono (padrão 90 dias), limpa por pg_cron.
-- 4. Exportação completa da empresa para o arquivo cifrado no navegador (a cifra é feita no cliente).
-- 5. Cópia diária: pg_cron chama a Edge Function `daily-backup` (se o Vault tiver `project_url` e
--    `backup_cron_key`), que grava `backups/<empresa>/<data>.json.gz` e guarda as 7 últimas.

create table public.change_history (
  id bigint generated always as identity primary key,
  company_id uuid not null references public.companies (id) on delete cascade,
  entity text not null check (entity in ('produto', 'preco', 'estoque', 'cliente', 'venda')),
  table_name text not null check (table_name in ('products', 'customers', 'sales', 'stock_movements')),
  record_id uuid not null,
  title text not null,
  -- [{field, label, before, after, before_text?, after_text?}]
  changes jsonb not null default '[]'::jsonb,
  user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  reverted_fields text[] not null default '{}',
  reverted_at timestamptz
);
create index change_history_company_idx on public.change_history (company_id, created_at desc);
create index change_history_entity_idx on public.change_history (company_id, entity, created_at desc);
create index change_history_record_idx on public.change_history (record_id);
-- Sem política: só pelas funções abaixo (o dono lê).
alter table public.change_history enable row level security;

-- Campos acompanhados (coluna, rótulo). Os mesmos que podem voltar.
create or replace function public.history_fields(p_table text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_table
    when 'products' then array[
      ['name', 'Nome'], ['sku', 'Código'], ['barcode', 'Código de barras'], ['category_id', 'Categoria'], ['unit', 'Unidade'],
      ['price_cents', 'Preço de venda'], ['cost_cents', 'Custo'], ['min_stock', 'Estoque mínimo'], ['description', 'Descrição'], ['active', 'Ativo']]
    when 'customers' then array[
      ['name', 'Nome'], ['phone', 'Telefone'], ['email', 'E-mail'], ['document', 'CPF ou CNPJ'], ['birthday', 'Aniversário'],
      ['address', 'Endereço'], ['tags', 'Tags'], ['notes', 'Anotações'], ['active', 'Ativo']]
    when 'sales' then array[['status', 'Situação'], ['total_cents', 'Total']]
  end;
$$;

create or replace function public.track_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  o jsonb;
  n jsonb;
  f text[];
  v_changes jsonb := '[]'::jsonb;
  v_item jsonb;
  v_entity text;
  v_title text;
  v_so_preco boolean := true;
  v_so_estoque boolean := true;
begin
  if not public.plan_allows(new.company_id, 'backup-diario') then
    return null;
  end if;

  if tg_table_name = 'stock_movements' then
    -- Venda, compra e estorno já ficam na própria venda ou compra.
    if new.kind in ('sale', 'purchase', 'reversal') then
      return null;
    end if;
    select p.name into v_title from public.products p where p.id = new.product_id;
    insert into public.change_history (company_id, entity, table_name, record_id, title, changes, user_id)
    values (new.company_id, 'estoque', 'stock_movements', new.product_id, coalesce(v_title, 'Produto'),
            jsonb_build_array(jsonb_build_object('field', 'quantity',
              'label', case new.kind when 'adjustment' then 'Ajuste' when 'count' then 'Contagem' when 'entry' then 'Entrada'
                                     when 'initial' then 'Estoque inicial' when 'transfer' then 'Transferência' else 'Movimento' end,
              'before', null, 'after', new.quantity, 'after_text', nullif(concat_ws(' · ', new.reason, new.note), ''))),
            auth.uid());
    return null;
  end if;

  o := to_jsonb(old);
  n := to_jsonb(new);
  foreach f slice 1 in array public.history_fields(tg_table_name) loop
    if (o -> f[1]) is distinct from (n -> f[1]) then
      v_item := jsonb_build_object('field', f[1], 'label', f[2], 'before', o -> f[1], 'after', n -> f[1]);
      if f[1] = 'category_id' then
        v_item := v_item || jsonb_build_object(
          'before_text', (select c.name from public.categories c where c.id::text = o ->> 'category_id'),
          'after_text', (select c.name from public.categories c where c.id::text = n ->> 'category_id'));
      end if;
      v_changes := v_changes || v_item;
      v_so_preco := v_so_preco and f[1] in ('price_cents', 'cost_cents');
      v_so_estoque := v_so_estoque and f[1] = 'min_stock';
    end if;
  end loop;
  if jsonb_array_length(v_changes) = 0 then
    return null;
  end if;

  if tg_table_name = 'products' then
    v_entity := case when v_so_preco then 'preco' when v_so_estoque then 'estoque' else 'produto' end;
    v_title := new.name;
  elsif tg_table_name = 'customers' then
    v_entity := 'cliente';
    v_title := new.name;
  else
    v_entity := 'venda';
    v_title := 'Venda nº ' || (n ->> 'number');
  end if;
  insert into public.change_history (company_id, entity, table_name, record_id, title, changes, user_id)
  values (new.company_id, v_entity, tg_table_name, new.id, v_title, v_changes, auth.uid());
  return null;
end;
$$;
revoke all on function public.track_changes() from public, anon, authenticated;

create trigger products_history after update on public.products for each row execute function public.track_changes();
create trigger customers_history after update on public.customers for each row execute function public.track_changes();
create trigger sales_history after update of status, total_cents on public.sales for each row execute function public.track_changes();
create trigger stock_movements_history after insert on public.stock_movements for each row execute function public.track_changes();

create or replace function public.history_guard(p_company uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono vê o histórico de alterações.' using errcode = '42501';
  end if;
  if not public.plan_allows(p_company, 'backup-diario') then
    raise exception 'O histórico de alterações faz parte do plano Deluxe.' using errcode = '53400', hint = 'backup-diario';
  end if;
end;
$$;

create or replace function public.history_entries(p_company uuid, p_entity text default null, p_limit int default 100, p_before bigint default null)
returns table (id bigint, created_at timestamptz, entity text, table_name text, record_id uuid, title text, changes jsonb,
               user_name text, reverted_fields text[], reverted_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.history_guard(p_company);
  return query
  select h.id, h.created_at, h.entity, h.table_name, h.record_id, h.title, h.changes,
         coalesce(u.raw_user_meta_data ->> 'name', u.email, 'Sistema'), h.reverted_fields, h.reverted_at
  from public.change_history h
  left join auth.users u on u.id = h.user_id
  where h.company_id = p_company and (p_entity is null or h.entity = p_entity) and (p_before is null or h.id < p_before)
  order by h.id desc
  limit least(greatest(coalesce(p_limit, 100), 1), 200);
end;
$$;

-- Volta um campo (ou todos os da alteração) de produto ou cliente para o valor de antes.
create or replace function public.revert_change(p_id bigint, p_field text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  h public.change_history;
  c jsonb;
  v_campos text[] := '{}';
  v_ok text[] := '{}';
  f text[];
begin
  select * into h from public.change_history where id = p_id;
  if not found then
    raise exception 'Alteração não encontrada.' using errcode = 'P0002';
  end if;
  perform public.history_guard(h.company_id);
  if not public.can_write(h.company_id) then
    raise exception 'A empresa está só para leitura.' using errcode = '42501';
  end if;
  if h.table_name not in ('products', 'customers') then
    raise exception 'Só produto e cliente voltam por aqui.' using errcode = '22023';
  end if;
  foreach f slice 1 in array public.history_fields(h.table_name) loop
    v_ok := v_ok || f[1];
  end loop;

  for c in select value from jsonb_array_elements(h.changes) loop
    if (p_field is null or c ->> 'field' = p_field) and not (c ->> 'field' = any (h.reverted_fields)) then
      if not (c ->> 'field' = any (v_ok)) then
        raise exception 'Esse campo não volta.' using errcode = '22023';
      end if;
      execute format('update public.%I set %I = (jsonb_populate_record(null::public.%I, jsonb_build_object(%L, $1))).%I where id = $2 and company_id = $3',
                     h.table_name, c ->> 'field', h.table_name, c ->> 'field', c ->> 'field')
        using c -> 'before', h.record_id, h.company_id;
      v_campos := v_campos || (c ->> 'field');
    end if;
  end loop;
  if cardinality(v_campos) = 0 then
    raise exception 'Nada para voltar.' using errcode = '22023';
  end if;
  update public.change_history
    set reverted_fields = reverted_fields || v_campos,
        reverted_at = case when cardinality(reverted_fields || v_campos) >= jsonb_array_length(changes) then now() else reverted_at end
  where id = h.id;
  perform public.audit_write(h.company_id, 'history.revert', jsonb_build_object('title', h.title, 'fields', to_jsonb(v_campos)));
end;
$$;

-- Retenção (dias) em companies.settings.history_retention_days.
create or replace function public.set_history_retention(p_company uuid, p_days int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.history_guard(p_company);
  if p_days not in (30, 90, 180, 365) then
    raise exception 'Escolha 30, 90, 180 ou 365 dias.' using errcode = '22023';
  end if;
  update public.companies set settings = settings || jsonb_build_object('history_retention_days', p_days) where id = p_company;
end;
$$;

create or replace function public.purge_change_history()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v int;
begin
  delete from public.change_history h
  using public.companies c
  where c.id = h.company_id
    and h.created_at < now() - make_interval(days => coalesce((c.settings ->> 'history_retention_days')::int, 90));
  get diagnostics v = row_count;
  return v;
end;
$$;
revoke all on function public.purge_change_history() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Backup
-- ---------------------------------------------------------------------------

-- Tudo da empresa, tabela por tabela (sem segredos nem dados de controle).
create or replace function public.backup_payload(p_company uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  t text;
  v jsonb;
  v_tables jsonb := '{}'::jsonb;
begin
  for t in
    select c.table_name
    from information_schema.columns c
    join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name and tb.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'company_id'
      and c.table_name not in ('gateway_accounts', 'gateway_events', 'notifications', 'reminder_queue', 'change_history',
                               'admin_access_logs', 'company_invites')
    order by c.table_name
  loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x) - ''ip_hash'' - ''secret_id'' - ''webhook_token_hash'' - ''receipt_token'' - ''public_code''), ''[]''::jsonb) from public.%I x where x.company_id = $1', t)
      into v using p_company;
    v_tables := v_tables || jsonb_build_object(t, v);
  end loop;
  return jsonb_build_object(
    'format', 'evo-backup-data',
    'version', 1,
    'company_id', p_company,
    'created_at', now(),
    'company', (select to_jsonb(c) - 'settings' from public.companies c where c.id = p_company),
    'tables', v_tables
  );
end;
$$;
revoke all on function public.backup_payload(uuid) from public, anon, authenticated;

-- O dono baixa para cifrar no navegador (fica no registro de alterações).
create or replace function public.backup_company_data(p_company uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.history_guard(p_company);
  perform public.audit_write(p_company, 'backup.download', '{}'::jsonb);
  return public.backup_payload(p_company);
end;
$$;

-- Para a Edge Function da cópia diária (service_role).
create or replace function public.backup_companies_due()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id from public.companies c
  where c.deletion_scheduled_for is null and public.plan_allows(c.id, 'backup-diario');
$$;
create or replace function public.backup_payload_service(p_company uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select public.backup_payload(p_company);
$$;
revoke all on function public.backup_companies_due() from public, anon, authenticated;
revoke all on function public.backup_payload_service(uuid) from public, anon, authenticated;
grant execute on function public.backup_companies_due(), public.backup_payload_service(uuid) to service_role;

-- Cópias diárias: bucket privado; só o dono lê a pasta da empresa. Quem grava é a Edge Function.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('backups', 'backups', false, 52428800, array['application/gzip', 'application/json'])
on conflict (id) do nothing;

create policy "backups: dono lê" on storage.objects
  for select to authenticated
  using (bucket_id = 'backups' and public.has_role(public.storage_company(name), 'owner')
         and public.plan_allows(public.storage_company(name), 'backup-diario'));

-- Chamado pelo pg_cron: pede a cópia diária à Edge Function. Sem os segredos no Vault, não faz nada.
create or replace function public.request_daily_backup()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_key text;
begin
  if to_regclass('vault.decrypted_secrets') is null or to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null then
    return false;
  end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into v_url using 'project_url';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into v_key using 'backup_cron_key';
  if v_url is null or v_key is null then
    return false;
  end if;
  execute 'select net.http_post(url := $1, body := ''{}''::jsonb, headers := $2, timeout_milliseconds := 60000)'
    using rtrim(v_url, '/') || '/functions/v1/daily-backup', jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', v_key);
  return true;
end;
$$;
revoke all on function public.request_daily_backup() from public, anon, authenticated;

revoke all on function public.history_fields(text) from public, anon;
revoke all on function public.history_guard(uuid) from public, anon;
revoke all on function public.history_entries(uuid, text, int, bigint) from public, anon;
revoke all on function public.revert_change(bigint, text) from public, anon;
revoke all on function public.set_history_retention(uuid, int) from public, anon;
revoke all on function public.backup_company_data(uuid) from public, anon;
grant execute on function public.history_entries(uuid, text, int, bigint), public.revert_change(bigint, text),
  public.set_history_retention(uuid, int), public.backup_company_data(uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('evo-history-purge', '15 7 * * *', 'select public.purge_change_history()');
    perform cron.schedule('evo-daily-backup', '30 6 * * *', 'select public.request_daily_backup()');
  else
    raise notice 'pg_cron indisponível: agende public.purge_change_history() e public.request_daily_backup() por fora.';
  end if;
end $$;
