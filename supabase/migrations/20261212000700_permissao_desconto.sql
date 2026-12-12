-- T8 (correções da vistoria): permissão "Dar desconto e mudar preço" (discount_prices).
-- Funcionário sem a permissão vende e orça só pelo preço cadastrado e sem desconto (de item ou da venda).
-- O dono sempre pode. Desligada por padrão. Orçamento já aprovado vira venda com os preços dele.
--
-- As funções existentes ganham linhas novas pelo mesmo método das migrations de módulos e de limites:
-- o corpo atual (a versão mais nova de cada uma) é lido, recebe o trecho e é regravado.

do $$
declare
  r record;
  v_def text;
begin
  for r in
    select * from (values
      -- 1) can(): a nova permissão entra na lista
      ('can', 1,
       'and p_perm in (''cancel_sales'', ''adjust_stock'', ''edit_products'', ''see_costs'')',
       'and p_perm in (''cancel_sales'', ''adjust_stock'', ''edit_products'', ''see_costs'', ''discount_prices'')'),
      -- 2) set_company_settings(): o dono pode ligar e desligar
      ('set_company_settings', 1,
       'if v_perm not in (''cancel_sales'', ''adjust_stock'', ''edit_products'', ''see_costs'') then',
       'if v_perm not in (''cancel_sales'', ''adjust_stock'', ''edit_products'', ''see_costs'', ''discount_prices'') then'),
      -- 3) create_sale(): preço e desconto
      ('create_sale', 1,
       'v_gasto numeric;',
       E'v_gasto numeric;\n  v_livre boolean;'),
      ('create_sale', 2,
       '-- 1ª passada: valida itens e calcula o subtotal.',
       E'-- Preço e desconto livres: dono, quem tem a permissão ou conversão de orçamento já aprovado.\n'
       || E'  v_livre := public.can(p_company, ''discount_prices'')\n'
       || E'    or coalesce(current_setting(''evo.preco_do_orcamento'', true), '''') = ''on'';\n'
       || E'  if not v_livre and v_sale_disc <> 0 then\n'
       || E'    raise exception ''Você não tem permissão para dar desconto.'' using errcode = ''42501'';\n'
       || E'  end if;\n\n  '
       || '-- 1ª passada: valida itens e calcula o subtotal.'),
      ('create_sale', 3,
       'v_bruto := round(v_qty * v_price)::bigint;',
       E'if not v_livre and (v_price <> v_prod.price_cents or v_disc <> 0) then\n'
       || E'      raise exception ''Você não tem permissão para mudar o preço ou dar desconto em %.'', v_prod.name using errcode = ''42501'';\n'
       || E'    end if;\n    '
       || 'v_bruto := round(v_qty * v_price)::bigint;'),
      -- 4) save_quote(): mesma regra
      ('save_quote', 1,
       'v_status text;',
       E'v_status text;\n  v_livre boolean;'),
      ('save_quote', 2,
       'for v_item in select * from jsonb_array_elements(p_quote -> ''items'') loop',
       E'v_livre := public.can(p_company, ''discount_prices'');\n'
       || E'  if not v_livre and v_qdisc <> 0 then\n'
       || E'    raise exception ''Você não tem permissão para dar desconto.'' using errcode = ''42501'';\n'
       || E'  end if;\n\n  '
       || 'for v_item in select * from jsonb_array_elements(p_quote -> ''items'') loop'),
      ('save_quote', 3,
       'v_linha := round(v_qty * v_price)::bigint - v_disc;',
       E'if not v_livre and (v_price <> v_prod.price_cents or v_disc <> 0) then\n'
       || E'      raise exception ''Você não tem permissão para mudar o preço ou dar desconto em %.'', v_prod.name using errcode = ''42501'';\n'
       || E'    end if;\n    '
       || 'v_linha := round(v_qty * v_price)::bigint - v_disc;'),
      -- 5) convert_quote_to_sale(): converte com os preços do orçamento aprovado
      ('convert_quote_to_sale', 1,
       'v_sale := public.create_sale(v_q.company_id, jsonb_build_object(',
       E'perform set_config(''evo.preco_do_orcamento'', ''on'', true);\n'
       || E'  v_sale := public.create_sale(v_q.company_id, jsonb_build_object('),
      ('convert_quote_to_sale', 2,
       'select not exists (select 1 from jsonb_array_elements(coalesce(p_payments',
       E'perform set_config(''evo.preco_do_orcamento'', ''off'', true);\n  '
       || 'select not exists (select 1 from jsonb_array_elements(coalesce(p_payments')
    ) as t(fn, n, ancora, novo)
    order by fn, n
  loop
    select pg_get_functiondef(p.oid) into v_def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = r.fn;
    if v_def is null then
      raise exception 'Função % não encontrada.', r.fn;
    end if;
    if (length(v_def) - length(replace(v_def, r.ancora, ''))) / length(r.ancora) <> 1 then
      raise exception 'Trecho % de % não encontrado (ou repetido).', r.n, r.fn;
    end if;
    execute replace(v_def, r.ancora, r.novo);
  end loop;
end $$;
