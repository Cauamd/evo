-- Fase 1, T6: onboarding guiado, importação por planilha e logo da empresa.
-- ADR 0009. A planilha é lida no navegador; o banco recebe linhas já normalizadas e
-- valida de novo cada uma. Uma linha ruim não derruba as outras: volta na lista de erros.

-- ---------------------------------------------------------------------------
-- Onboarding
-- ---------------------------------------------------------------------------

-- Marca o fim do onboarding guiado (o dono pode pular; marca do mesmo jeito).
create or replace function public.finish_onboarding(p_company uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quando timestamptz := now();
begin
  if not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono da empresa conclui o início guiado.' using errcode = '42501';
  end if;
  update public.companies c
  set settings = c.settings || jsonb_build_object('onboarded_at', v_quando)
  where c.id = p_company and not (c.settings ? 'onboarded_at');
  return (select (settings ->> 'onboarded_at')::timestamptz from public.companies where id = p_company);
end;
$$;

-- ---------------------------------------------------------------------------
-- Importação
-- ---------------------------------------------------------------------------

-- Importa produtos ou clientes. p_rows é um array de objetos já normalizados pelo app
-- (centavos, só números em telefone e documento). Devolve:
--   { "inserted": n, "skipped": [{ "row": i, "reason": "..." }], "errors": [{ "row": i, "message": "..." }] }
-- "row" é o índice no array (0 = primeira linha de dados). Duplicados são pulados, nunca sobrescritos.
create or replace function public.import_rows(p_company uuid, p_kind text, p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
  v_i int := -1;
  v_inserted int := 0;
  v_skipped jsonb := '[]'::jsonb;
  v_errors jsonb := '[]'::jsonb;
  v_cat uuid;
  v_prod uuid;
  v_kind text;
  v_nome text;
  v_cat_nome text;
  v_estoque numeric;
  v_track boolean;
  v_phone text;
  v_doc text;
begin
  if p_kind not in ('products', 'customers') then
    raise exception 'Tipo de importação desconhecido.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_rows) <> 'array' then
    raise exception 'As linhas precisam vir em lista.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) > 2000 then
    raise exception 'Importe até 2.000 linhas por vez.' using errcode = '22023';
  end if;
  if not public.is_member(p_company) or not public.can_write(p_company) then
    raise exception 'Você não pode importar nesta empresa.' using errcode = '42501';
  end if;

  if p_kind = 'products' then
    if not public.module_enabled(p_company, 'products') or not public.can(p_company, 'edit_products') then
      raise exception 'Você não pode cadastrar produtos nesta empresa.' using errcode = '42501';
    end if;
  else
    if not public.module_enabled(p_company, 'customers') then
      raise exception 'O módulo Clientes está desligado.' using errcode = '42501';
    end if;
  end if;

  for v_row in select * from jsonb_array_elements(p_rows) loop
    v_i := v_i + 1;
    begin
      if p_kind = 'products' then
        v_kind := coalesce(nullif(v_row ->> 'kind', ''), 'product');
        v_nome := btrim(coalesce(v_row ->> 'name', ''));
        if exists (
          select 1 from public.products p
          where p.company_id = p_company and p.kind = v_kind and lower(p.name) = lower(v_nome)
        ) then
          v_skipped := v_skipped || jsonb_build_object('row', v_i, 'reason', 'Já existe um cadastro com esse nome.');
          continue;
        end if;

        v_cat := null;
        v_cat_nome := regexp_replace(btrim(coalesce(v_row ->> 'category', '')), '\s+', ' ', 'g');
        if v_cat_nome <> '' then
          select c.id into v_cat from public.categories c
          where c.company_id = p_company and c.kind = v_kind and lower(c.name) = lower(v_cat_nome);
          if v_cat is null then
            insert into public.categories (company_id, name, kind)
            values (p_company, v_cat_nome, v_kind)
            returning id into v_cat;
          end if;
        end if;

        v_track := v_kind <> 'service' and coalesce((v_row ->> 'track_stock')::boolean, true);
        insert into public.products (company_id, kind, name, sku, category_id, unit, price_cents,
                                     cost_cents, min_stock, track_stock)
        values (p_company, v_kind, v_nome, nullif(btrim(coalesce(v_row ->> 'sku', '')), ''), v_cat,
                coalesce(nullif(v_row ->> 'unit', ''), 'un'),
                coalesce((v_row ->> 'price_cents')::bigint, 0),
                coalesce((v_row ->> 'cost_cents')::bigint, 0),
                coalesce((v_row ->> 'min_stock')::numeric, 0),
                v_track)
        returning id into v_prod;

        v_estoque := coalesce((v_row ->> 'initial_stock')::numeric, 0);
        if v_estoque < 0 then
          raise exception 'O saldo inicial não pode ser negativo.' using errcode = '22023';
        end if;
        if v_track and v_estoque > 0 then
          if not public.module_enabled(p_company, 'stock') then
            raise exception 'Ligue o módulo Estoque para importar saldo.' using errcode = '42501';
          end if;
          insert into public.stock_movements (company_id, product_id, quantity, kind, ref_type)
          values (p_company, v_prod, v_estoque, 'initial', 'import');
        end if;
      else
        v_phone := nullif(v_row ->> 'phone', '');
        v_doc := nullif(v_row ->> 'document', '');
        if (v_doc is not null and exists (
              select 1 from public.customers c where c.company_id = p_company and c.document = v_doc))
           or (v_phone is not null and exists (
              select 1 from public.customers c where c.company_id = p_company and c.phone = v_phone)) then
          v_skipped := v_skipped || jsonb_build_object('row', v_i, 'reason', 'Já existe um cliente com esse telefone ou documento.');
          continue;
        end if;
        insert into public.customers (company_id, name, phone, email, document, address, birthday, notes)
        values (p_company, btrim(coalesce(v_row ->> 'name', '')), v_phone,
                nullif(lower(btrim(coalesce(v_row ->> 'email', ''))), ''), v_doc,
                coalesce(v_row -> 'address', '{}'::jsonb),
                nullif(v_row ->> 'birthday', '')::date,
                nullif(btrim(coalesce(v_row ->> 'notes', '')), ''));
      end if;
      v_inserted := v_inserted + 1;
    exception
      when insufficient_privilege then
        raise;
      when unique_violation then
        v_errors := v_errors || jsonb_build_object('row', v_i, 'message', 'Código repetido: já existe outro item com esse código.');
      when others then
        v_errors := v_errors || jsonb_build_object('row', v_i, 'message',
          case sqlstate
            when '23514' then 'Algum valor não é aceito (confira preço, unidade, telefone e documento).'
            when '22007' then 'Data inválida. Use dia/mês/ano.'
            when '22008' then 'Data inválida. Use dia/mês/ano.'
            when '22P02' then 'Número inválido.'
            else sqlerrm
          end);
    end;
  end loop;

  return jsonb_build_object('inserted', v_inserted, 'skipped', v_skipped, 'errors', v_errors);
end;
$$;

-- ---------------------------------------------------------------------------
-- Logo da empresa
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('company-logos', 'company-logos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "company-logos: dono envia" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'company-logos' and public.has_role(public.storage_company(name), 'owner'));
create policy "company-logos: dono troca" on storage.objects
  for update to authenticated
  using (bucket_id = 'company-logos' and public.has_role(public.storage_company(name), 'owner'));
create policy "company-logos: dono apaga" on storage.objects
  for delete to authenticated
  using (bucket_id = 'company-logos' and public.has_role(public.storage_company(name), 'owner'));

revoke all on function public.finish_onboarding(uuid) from public, anon;
revoke all on function public.import_rows(uuid, text, jsonb) from public, anon;
grant execute on function public.finish_onboarding(uuid) to authenticated;
grant execute on function public.import_rows(uuid, text, jsonb) to authenticated;
