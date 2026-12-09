-- F3 T11: código de barras no produto e contagem de inventário em lote (ajuste auditado, nível Avançado).

alter table public.products add column barcode text check (barcode is null or barcode ~ '^[0-9A-Za-z-]{4,40}$');
create unique index products_barcode_unico on public.products (company_id, barcode) where barcode is not null;
grant insert (barcode) on public.products to authenticated;
grant update (barcode) on public.products to authenticated;

-- Produto pelo código de barras (venda, contagem e cadastro pelo leitor).
create or replace function public.product_by_barcode(p_company uuid, p_barcode text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_member(p_company) then
    raise exception 'Você não faz parte desta empresa.' using errcode = '42501';
  end if;
  select id into v_id from public.products where company_id = p_company and barcode = btrim(p_barcode) and active;
  return v_id;
end;
$$;

-- Contagem: p_items = [{product_id, counted}]. Ajusta só o que difere do saldo, com motivo "contagem".
-- Devolve [{product_id, before, counted, diff}] dos itens ajustados.
create or replace function public.stock_count(p_company uuid, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_prod uuid;
  v_counted numeric;
  v_antes numeric;
  v_out jsonb := '[]'::jsonb;
begin
  if auth.uid() is null or not public.is_member(p_company) then
    raise exception 'Você não faz parte desta empresa.' using errcode = '42501';
  end if;
  if public.module_level(p_company, 'stock') is distinct from 'avancado' then
    raise exception 'A contagem de inventário faz parte do nível Avançado (plano Deluxe).' using errcode = '53400', hint = 'stock';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 500 then
    raise exception 'Informe de 1 a 500 itens contados.' using errcode = '22023';
  end if;
  for v_item in select * from jsonb_array_elements(p_items) loop
    begin
      v_prod := (v_item ->> 'product_id')::uuid;
      v_counted := (v_item ->> 'counted')::numeric;
    exception when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'Item de contagem inválido.' using errcode = '22023';
    end;
    if v_counted is null or v_counted < 0 then
      raise exception 'A quantidade contada não pode ser negativa.' using errcode = '22023';
    end if;
    if not exists (select 1 from public.products where id = v_prod and company_id = p_company) then
      raise exception 'Produto não encontrado.' using errcode = '22023';
    end if;
    select coalesce(quantity, 0) into v_antes from public.stock_levels where product_id = v_prod;
    v_antes := coalesce(v_antes, 0);
    if v_counted <> v_antes then
      perform public.adjust_stock(v_prod, v_counted - v_antes, 'adjustment', 'count', 'Contagem de inventário');
      v_out := v_out || jsonb_build_object('product_id', v_prod, 'before', v_antes, 'counted', v_counted, 'diff', v_counted - v_antes);
    end if;
  end loop;
  return v_out;
end;
$$;

revoke all on function public.product_by_barcode(uuid, text), public.stock_count(uuid, jsonb) from public, anon;
grant execute on function public.product_by_barcode(uuid, text), public.stock_count(uuid, jsonb) to authenticated;
