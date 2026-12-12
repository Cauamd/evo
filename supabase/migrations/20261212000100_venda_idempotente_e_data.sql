-- T1 (correções da vistoria): create_sale com data limitada e reenvio seguro.
-- 1) sold_at só vale entre agora - 7 dias e agora. Mais antiga entra com a data de hoje e a data
--    original na observação (a data antiga não escapa mais do limite de vendas do mês).
-- 2) Dois envios do mesmo id (fila do app) não geram erro: o 2º devolve duplicate = true.
-- Base: versão de 20261208000200_variacoes_ficha_tecnica.sql.

create or replace function public.create_sale(p_company uuid, p_sale jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_existente public.sales;
  v_customer uuid;
  v_item jsonb;
  v_pay jsonb;
  v_prod public.products;
  v_qty numeric;
  v_price bigint;
  v_disc bigint;
  v_sur bigint;
  v_bruto bigint;
  v_linha bigint;
  v_subtotal bigint := 0;
  v_sale_disc bigint;
  v_sale_sur bigint;
  v_total bigint;
  v_pagos bigint := 0;
  v_troco bigint := 0;
  v_amount bigint;
  v_received bigint;
  v_method text;
  v_due date;
  v_number bigint;
  v_pos int := 0;
  v_avisos jsonb := '[]'::jsonb;
  v_falta record;
  v_rec record;
  v_gasto numeric;
  v_sold timestamptz;
  v_nota_data text;
begin
  if auth.uid() is null or not public.is_member(p_company) then
    raise exception 'Você não faz parte desta empresa.' using errcode = '42501';
  end if;
  if not public.module_enabled(p_company, 'sales') then
    raise exception 'O módulo Vendas está desligado.' using errcode = '42501';
  end if;
  if not public.can_write(p_company) then
    raise exception 'A empresa está só para consulta. Fale com o suporte do Evo.' using errcode = '42501';
  end if;

  begin
    v_id := coalesce(nullif(p_sale ->> 'id', '')::uuid, gen_random_uuid());
    v_customer := nullif(p_sale ->> 'customer_id', '')::uuid;
    v_sale_disc := coalesce((p_sale ->> 'discount_cents')::bigint, 0);
    v_sale_sur := coalesce((p_sale ->> 'surcharge_cents')::bigint, 0);
    v_sold := coalesce(nullif(p_sale ->> 'sold_at', '')::timestamptz, now());
  exception when invalid_text_representation or numeric_value_out_of_range
                 or invalid_datetime_format or datetime_field_overflow then
    raise exception 'Dados da venda inválidos.' using errcode = '22023';
  end;

  -- Data da venda: nunca no futuro; até 7 dias para trás vale a data do aparelho. Mais antiga
  -- entra com a data de hoje e a data original vai na observação (não burla o limite do mês).
  if v_sold > now() then
    v_sold := now();
  elsif v_sold < now() - interval '7 days' then
    v_nota_data := 'Venda feita em ' || to_char(v_sold at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') || ' (registrada depois)';
    v_sold := now();
  end if;

  -- Dois envios do mesmo id ao mesmo tempo esperam um pelo outro: o 2º já encontra a venda pronta.
  perform pg_advisory_xact_lock(hashtextextended(v_id::text, 0));

  -- Idempotência: a mesma venda reenviada (conexão ruim) devolve a que já existe.
  select * into v_existente from public.sales where id = v_id;
  if found then
    if v_existente.company_id <> p_company then
      raise exception 'Venda inválida.' using errcode = '42501';
    end if;
    return jsonb_build_object('id', v_existente.id, 'number', v_existente.number,
      'total_cents', v_existente.total_cents, 'change_cents', 0, 'duplicate', true, 'warnings', '[]'::jsonb);
  end if;

  if v_customer is not null and not exists (
    select 1 from public.customers c where c.id = v_customer and c.company_id = p_company
  ) then
    raise exception 'Cliente não encontrado.' using errcode = '23503';
  end if;
  if v_sale_disc < 0 or v_sale_sur < 0 then
    raise exception 'Desconto e acréscimo não podem ser negativos.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_sale -> 'items') <> 'array' or jsonb_array_length(p_sale -> 'items') = 0 then
    raise exception 'Adicione pelo menos um item.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_sale -> 'items') > 300 then
    raise exception 'Venda com itens demais.' using errcode = '22023';
  end if;

  -- 1ª passada: valida itens e calcula o subtotal.
  for v_item in select * from jsonb_array_elements(p_sale -> 'items') loop
    begin
      v_qty := (v_item ->> 'quantity')::numeric;
      v_price := (v_item ->> 'unit_price_cents')::bigint;
      v_disc := coalesce((v_item ->> 'discount_cents')::bigint, 0);
      v_sur := coalesce((v_item ->> 'surcharge_cents')::bigint, 0);
    exception when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'Item da venda inválido.' using errcode = '22023';
    end;
    select * into v_prod from public.products
    where id = nullif(v_item ->> 'product_id', '')::uuid and company_id = p_company;
    if not found then
      raise exception 'Produto não encontrado.' using errcode = '23503';
    end if;
    if not v_prod.active then
      raise exception '% está inativo.', v_prod.name using errcode = '22023';
    end if;
    if v_prod.kind = 'supply' then
      raise exception '% é insumo e não pode ser vendido.', v_prod.name using errcode = '22023';
    end if;
    if exists (select 1 from public.products c where c.parent_id = v_prod.id and c.active) then
      raise exception 'Escolha a variação de % (tamanho ou cor).', v_prod.name using errcode = '22023';
    end if;
    if v_qty is null or v_qty <= 0 or v_qty > 999999 then
      raise exception 'Quantidade inválida em %.', v_prod.name using errcode = '22023';
    end if;
    if v_price is null or v_price < 0 or v_disc < 0 or v_sur < 0 then
      raise exception 'Preço, desconto ou acréscimo inválido em %.', v_prod.name using errcode = '22023';
    end if;
    v_bruto := round(v_qty * v_price)::bigint;
    if v_disc > v_bruto + v_sur then
      raise exception 'O desconto em % é maior que o valor do item.', v_prod.name using errcode = '22023';
    end if;
    v_subtotal := v_subtotal + v_bruto - v_disc + v_sur;
  end loop;

  v_total := v_subtotal - v_sale_disc + v_sale_sur;
  if v_total < 0 then
    raise exception 'O desconto é maior que o total da venda.' using errcode = '22023';
  end if;

  -- Pagamentos: valida e soma.
  if jsonb_typeof(coalesce(p_sale -> 'payments', '[]'::jsonb)) <> 'array' then
    raise exception 'Pagamentos inválidos.' using errcode = '22023';
  end if;
  for v_pay in select * from jsonb_array_elements(coalesce(p_sale -> 'payments', '[]'::jsonb)) loop
    v_method := v_pay ->> 'method';
    begin
      v_amount := (v_pay ->> 'amount_cents')::bigint;
      v_received := nullif(v_pay ->> 'received_cents', '')::bigint;
      v_due := nullif(v_pay ->> 'due_date', '')::date;
    exception when invalid_text_representation or numeric_value_out_of_range or invalid_datetime_format then
      raise exception 'Pagamento inválido.' using errcode = '22023';
    end;
    if v_method is null or v_method not in ('cash', 'pix', 'card', 'store_credit') then
      raise exception 'Forma de pagamento inválida.' using errcode = '22023';
    end if;
    if v_amount is null or v_amount <= 0 then
      raise exception 'Valor de pagamento inválido.' using errcode = '22023';
    end if;
    if v_received is not null and (v_method <> 'cash' or v_received < v_amount) then
      raise exception 'O valor recebido em dinheiro precisa cobrir o pagamento.' using errcode = '22023';
    end if;
    if v_method = 'store_credit' then
      if v_customer is null then
        raise exception 'Venda fiado precisa de cliente.' using errcode = '22023';
      end if;
      if v_due is null then
        raise exception 'Informe o vencimento do fiado.' using errcode = '22023';
      end if;
    end if;
    v_pagos := v_pagos + v_amount;
    v_troco := v_troco + coalesce(v_received - v_amount, 0);
  end loop;

  if v_pagos <> v_total then
    raise exception 'Os pagamentos (% centavos) precisam fechar o total da venda (% centavos).', v_pagos, v_total
      using errcode = '23514';
  end if;

  v_number := public.next_number(p_company, 'sale');

  begin
    insert into public.sales (id, company_id, number, customer_id, subtotal_cents, discount_cents,
                              surcharge_cents, total_cents, notes, sold_at)
    values (v_id, p_company, v_number, v_customer, v_subtotal, v_sale_disc, v_sale_sur, v_total,
            nullif(concat_ws(E'\n', nullif(btrim(coalesce(p_sale ->> 'notes', '')), ''), v_nota_data), ''),
            v_sold);
  exception when unique_violation then
    -- Mesmo id já gravado (corrida entre reenvios): devolve a venda que existe, como no reenvio.
    select * into v_existente from public.sales where id = v_id;
    if found and v_existente.company_id = p_company then
      return jsonb_build_object('id', v_existente.id, 'number', v_existente.number,
        'total_cents', v_existente.total_cents, 'change_cents', 0, 'duplicate', true, 'warnings', '[]'::jsonb);
    end if;
    raise;
  end;

  -- 2ª passada: itens, movimentos de estoque do produto e baixa dos insumos da ficha.
  for v_item in select * from jsonb_array_elements(p_sale -> 'items') loop
    v_pos := v_pos + 1;
    v_qty := (v_item ->> 'quantity')::numeric;
    v_price := (v_item ->> 'unit_price_cents')::bigint;
    v_disc := coalesce((v_item ->> 'discount_cents')::bigint, 0);
    v_sur := coalesce((v_item ->> 'surcharge_cents')::bigint, 0);
    select * into v_prod from public.products where id = (v_item ->> 'product_id')::uuid;
    v_linha := round(v_qty * v_price)::bigint - v_disc + v_sur;

    -- O custo guardado na venda é o da ficha técnica (se houver) no momento da venda.
    insert into public.sale_items (company_id, sale_id, product_id, position, description, quantity,
                                   unit_price_cents, discount_cents, surcharge_cents, total_cents, unit_cost_cents)
    values (p_company, v_id, v_prod.id, v_pos, v_prod.name, v_qty, v_price, v_disc, v_sur, v_linha,
            coalesce(public.recipe_cost(v_prod.id), v_prod.cost_cents));

    if v_prod.track_stock then
      insert into public.stock_movements (company_id, product_id, quantity, kind, ref_type, ref_id)
      values (p_company, v_prod.id, -v_qty, 'sale', 'sale', v_id);
    end if;

    for v_rec in
      select r.supply_id, r.quantity, s.track_stock
      from public.recipe_items r
      join public.products s on s.id = r.supply_id
      where r.product_id = v_prod.id
    loop
      v_gasto := round(v_rec.quantity * v_qty, 3);
      if v_rec.track_stock and v_gasto > 0 then
        insert into public.stock_movements (company_id, product_id, quantity, kind, ref_type, ref_id, note)
        values (p_company, v_rec.supply_id, -v_gasto, 'sale', 'sale', v_id, 'Insumo da venda #' || v_number);
      end if;
    end loop;
  end loop;

  for v_pay in select * from jsonb_array_elements(coalesce(p_sale -> 'payments', '[]'::jsonb)) loop
    insert into public.sale_payments (company_id, sale_id, method, amount_cents, received_cents, due_date, paid_at)
    values (p_company, v_id, v_pay ->> 'method', (v_pay ->> 'amount_cents')::bigint,
            nullif(v_pay ->> 'received_cents', '')::bigint, nullif(v_pay ->> 'due_date', '')::date,
            case when v_pay ->> 'method' = 'store_credit' then null else now() end);
  end loop;

  -- Saldo negativo depois da venda (do produto ou de um insumo): bloqueia (desfaz tudo) ou avisa.
  for v_falta in
    select p.id, p.name, l.quantity
    from public.stock_levels l
    join public.products p on p.id = l.product_id
    where l.product_id in (
        select m.product_id from public.stock_movements m
        where m.ref_type = 'sale' and m.ref_id = v_id and m.kind = 'sale')
      and l.quantity < 0
  loop
    if public.stock_policy(p_company) = 'block' then
      raise exception 'Sem saldo de %: faltam % no estoque.', v_falta.name, abs(v_falta.quantity)
        using errcode = '23514';
    end if;
    v_avisos := v_avisos || jsonb_build_object('product_id', v_falta.id, 'name', v_falta.name, 'quantity', v_falta.quantity);
  end loop;

  return jsonb_build_object('id', v_id, 'number', v_number, 'total_cents', v_total,
    'change_cents', v_troco, 'duplicate', false, 'warnings', v_avisos);
end;
$$;
