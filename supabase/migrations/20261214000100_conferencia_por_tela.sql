-- F4 T2b (ADR 0030): o banco confere a tela e a ação do funcionário em cada tabela e função.
-- O dono passa sempre (can_screen é verdadeiro para ele). As telas de apoio (produtos e clientes na venda, por
-- exemplo) ficam legíveis para quem usa uma tela que precisa delas.

-- Qualquer uma das telas, na ação pedida.
create or replace function public.can_screen_any(p_company uuid, p_screens text[], p_action text default 'view')
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_role(p_company, 'owner')
    or exists (
      select 1 from public.company_members m, unnest(p_screens) s
      where m.company_id = p_company and m.user_id = auth.uid() and m.active and m.blocked_at is null and m.role = 'staff'
        and coalesce(m.permissions -> 'screens' -> s, '[]'::jsonb) ? p_action
    );
$$;

revoke all on function public.can_screen_any(uuid, text[], text) from public, anon;
grant execute on function public.can_screen_any(uuid, text[], text) to authenticated;

-- Compras: além do custo, a tela de Compras.
create or replace function public.can_purchase(p_company uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.module_enabled(p_company, 'purchases') and public.can(p_company, 'see_costs')
    and public.can_screen(p_company, 'purchases', 'view');
$$;

-- App antigo: "Ver custo" valia também para Compras; continua valendo.
create or replace function public.apply_legacy_permission(p_company uuid, p_perm text, p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tela text;
  v_acoes jsonb;
begin
  if p_perm in ('see_costs', 'discount_prices') then
    update public.company_members
      set permissions = jsonb_set(permissions, array['special', p_perm], to_jsonb(p_on), true), profile = 'custom'
    where company_id = p_company and role = 'staff';
    if p_perm = 'see_costs' then
      update public.company_members
        set permissions = case when p_on
          then jsonb_set(permissions, '{screens,purchases}', '["view", "create", "edit", "delete"]'::jsonb, true)
          else permissions #- '{screens,purchases}' end
      where company_id = p_company and role = 'staff';
    end if;
    return;
  end if;
  v_tela := case p_perm when 'edit_products' then 'products' when 'adjust_stock' then 'stock' when 'cancel_sales' then 'sales' end;
  v_acoes := case
    when p_perm = 'cancel_sales' and p_on then '["view", "create", "edit", "delete"]'::jsonb
    when p_perm = 'cancel_sales' then '["view", "create", "edit"]'::jsonb
    when p_on then '["view", "create", "edit", "delete"]'::jsonb
    else '["view"]'::jsonb end;
  update public.company_members
    set permissions = jsonb_set(permissions, array['screens', v_tela], v_acoes, true), profile = 'custom'
  where company_id = p_company and role = 'staff';
end;
$$;

-- ---------------------------------------------------------------------------
-- Políticas (mesmas regras de antes + a tela)
-- ---------------------------------------------------------------------------

-- Vendas: tela de Vendas, Dashboard, Caixa e o histórico do cliente.
drop policy "sales: membros leem com Vendas ligado" on public.sales;
create policy "sales: membros leem com Vendas ligado" on public.sales for select to authenticated
  using (public.module_enabled(company_id, 'sales') and public.can_screen_any(company_id, array['sales', 'dashboard', 'cash', 'customers']));
drop policy "sale_items: membros leem com Vendas ligado" on public.sale_items;
create policy "sale_items: membros leem com Vendas ligado" on public.sale_items for select to authenticated
  using (public.module_enabled(company_id, 'sales') and public.can_screen_any(company_id, array['sales', 'dashboard', 'cash', 'customers']));
drop policy "sale_payments: membros leem com Vendas ligado" on public.sale_payments;
create policy "sale_payments: membros leem com Vendas ligado" on public.sale_payments for select to authenticated
  using (public.module_enabled(company_id, 'sales') and public.can_screen_any(company_id, array['sales', 'dashboard', 'cash', 'customers']));
drop policy "receivable_payments: membros leem com Vendas ligado" on public.receivable_payments;
create policy "receivable_payments: membros leem com Vendas ligado" on public.receivable_payments for select to authenticated
  using (public.module_enabled(company_id, 'sales') and public.can_screen_any(company_id, array['sales', 'cash', 'customers']));

-- Orçamentos
drop policy "quotes: membros leem" on public.quotes;
create policy "quotes: membros leem" on public.quotes for select to authenticated
  using (public.is_member(company_id) and public.module_enabled(company_id, 'quotes') and public.can_screen_any(company_id, array['quotes', 'customers']));
drop policy "quote_items: membros leem" on public.quote_items;
create policy "quote_items: membros leem" on public.quote_items for select to authenticated
  using (public.is_member(company_id) and public.module_enabled(company_id, 'quotes') and public.can_screen_any(company_id, array['quotes', 'customers']));

-- Caixa
drop policy "cash_sessions: membros leem" on public.cash_sessions;
create policy "cash_sessions: membros leem" on public.cash_sessions for select to authenticated
  using (public.is_member(company_id) and public.module_enabled(company_id, 'cash') and public.can_screen(company_id, 'cash'));
drop policy "cash_entries: membros leem" on public.cash_entries;
create policy "cash_entries: membros leem" on public.cash_entries for select to authenticated
  using (public.is_member(company_id) and public.module_enabled(company_id, 'cash') and public.can_screen(company_id, 'cash'));

-- Clientes: a ficha serve à venda, ao orçamento e ao funil.
drop policy "customers: membros leem" on public.customers;
create policy "customers: membros leem" on public.customers for select to authenticated
  using (public.module_enabled(company_id, 'customers') and public.can_screen_any(company_id, array['customers', 'sales', 'quotes', 'funnel', 'cash']));
drop policy "customers: membros cadastram" on public.customers;
create policy "customers: membros cadastram" on public.customers for insert to authenticated
  with check (public.module_enabled(company_id, 'customers') and public.can_write(company_id)
    and public.can_screen_any(company_id, array['customers', 'sales', 'quotes', 'funnel'], 'create'));
drop policy "customers: membros alteram" on public.customers;
create policy "customers: membros alteram" on public.customers for update to authenticated
  using (public.module_enabled(company_id, 'customers') and public.can_screen_any(company_id, array['customers', 'funnel'], 'edit'))
  with check (public.can_write(company_id));
drop policy "customer_notes: membros leem" on public.customer_notes;
create policy "customer_notes: membros leem" on public.customer_notes for select to authenticated
  using (public.module_enabled(company_id, 'customer_history') and public.can_screen_any(company_id, array['customers', 'funnel']));
drop policy "customer_notes: membros anotam" on public.customer_notes;
create policy "customer_notes: membros anotam" on public.customer_notes for insert to authenticated
  with check (public.module_enabled(company_id, 'customer_history') and public.can_write(company_id) and created_by = auth.uid()
    and public.can_screen_any(company_id, array['customers', 'funnel']));

-- Produtos: cadastro de apoio para venda, orçamento, estoque, compras e caixa.
drop policy "products: membros leem" on public.products;
create policy "products: membros leem" on public.products for select to authenticated
  using (public.module_enabled(company_id, 'products') and public.can_screen_any(company_id, array['products', 'sales', 'quotes', 'stock', 'purchases', 'cash', 'dashboard']));
drop policy "products: quem edita produtos cria" on public.products;
create policy "products: quem edita produtos cria" on public.products for insert to authenticated
  with check (public.module_enabled(company_id, 'products') and public.can_write(company_id) and public.can_screen(company_id, 'products', 'create'));
drop policy "categories: membros leem" on public.categories;
create policy "categories: membros leem" on public.categories for select to authenticated
  using (public.module_enabled(company_id, 'products') and public.can_screen_any(company_id, array['products', 'sales', 'quotes', 'stock', 'purchases']));
drop policy "recipe_items: membros leem" on public.recipe_items;
create policy "recipe_items: membros leem" on public.recipe_items for select to authenticated
  using (public.module_enabled(company_id, 'products') and public.can_screen_any(company_id, array['products', 'stock', 'purchases']));
drop policy "stock_levels: membros leem" on public.stock_levels;
create policy "stock_levels: membros leem" on public.stock_levels for select to authenticated
  using (public.module_enabled(company_id, 'products') and public.can_screen_any(company_id, array['products', 'sales', 'quotes', 'stock', 'purchases']));
drop policy "stock_movements: membros leem com Estoque ligado" on public.stock_movements;
create policy "stock_movements: membros leem com Estoque ligado" on public.stock_movements for select to authenticated
  using (public.module_enabled(company_id, 'stock') and public.can_screen(company_id, 'stock'));

-- Fornecedores: tela de Compras (e o cadastro do produto, que mostra o preço por fornecedor).
drop policy "suppliers: membros leem com Compras ligado" on public.suppliers;
create policy "suppliers: membros leem com Compras ligado" on public.suppliers for select to authenticated
  using (public.module_enabled(company_id, 'purchases') and public.can_screen_any(company_id, array['purchases', 'products']));

-- ---------------------------------------------------------------------------
-- Funções: conferência logo no início (empresa no argumento) ou junto da conferência de membro
-- ---------------------------------------------------------------------------

do $$
declare
  r record;
  v_def text;
  v_novo text;
begin
  for r in
    select * from (values
      ('create_sale', 'public.can_screen(p_company, ''sales'', ''create'')'),
      ('open_cash_session', 'public.can_screen(p_company, ''cash'', ''create'')'),
      ('cash_move', 'public.can_screen(p_company, ''cash'', ''create'')'),
      ('save_quote', 'public.can_screen_any(p_company, array[''quotes''], ''create'') or public.can_screen_any(p_company, array[''quotes''], ''edit'')'),
      ('create_purchase', 'public.can_screen(p_company, ''purchases'', ''create'')'),
      ('stock_count', 'public.can_screen(p_company, ''stock'', ''edit'')'),
      ('restock_list', 'public.can_screen_any(p_company, array[''stock'', ''purchases''])'),
      ('receivables', 'public.can_screen_any(p_company, array[''sales'', ''cash'', ''customers''])'),
      ('dashboard_metrics', 'public.can_screen(p_company, ''dashboard'')'),
      ('sales_summary', 'public.can(p_company, ''see_reports'') or public.can_screen(p_company, ''dashboard'')'),
      ('purchases_summary', 'public.can(p_company, ''see_reports'')'),
      ('best_customers', 'public.can(p_company, ''see_reports'') or public.can_screen(p_company, ''dashboard'')')
    ) as t(fn, cond)
  loop
    select pg_get_functiondef(p.oid) into v_def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = r.fn;
    if v_def is null then
      raise exception 'Função % não encontrada.', r.fn;
    end if;
    v_novo := regexp_replace(v_def, '\nbegin\s*\n',
      E'\nbegin\n  if auth.uid() is not null and not (' || r.cond || E') then\n'
      || E'    raise exception ''Seu acesso não libera esta tela. Peça ao dono.'' using errcode = ''42501'';\n  end if;\n');
    if v_novo = v_def then
      raise exception 'Início de % não encontrado.', r.fn;
    end if;
    execute v_novo;
  end loop;

  -- Empresa vinda da linha: a conferência entra junto da de membro.
  for r in
    select * from (values
      ('receive_payment', 'not public.is_member(v_pay.company_id) then',
       'not public.is_member(v_pay.company_id) or not public.can_screen_any(v_pay.company_id, array[''sales'', ''cash'', ''customers''], ''edit'') then'),
      ('set_sale_seller', 'not public.can_write(v_company) then',
       'not public.can_write(v_company) or not public.can_screen(v_company, ''sales'', ''edit'') then'),
      ('receive_purchase', 'not public.is_member(v_pur.company_id) then',
       'not public.is_member(v_pur.company_id) or not public.can_screen(v_pur.company_id, ''purchases'', ''edit'') then'),
      ('set_purchase_paid', 'not public.is_member(v_pur.company_id) then',
       'not public.is_member(v_pur.company_id) or not public.can_screen(v_pur.company_id, ''purchases'', ''edit'') then'),
      ('cancel_purchase', 'not public.is_member(v_pur.company_id) then',
       'not public.is_member(v_pur.company_id) or not public.can_screen(v_pur.company_id, ''purchases'', ''delete'') then'),
      ('customer_top_products', 'not public.is_member(v_company) then',
       'not public.is_member(v_company) or not public.can_screen_any(v_company, array[''customers'', ''sales'']) then')
    ) as t(fn, ancora, novo)
  loop
    select pg_get_functiondef(p.oid) into v_def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = r.fn;
    if v_def is null then
      raise exception 'Função % não encontrada.', r.fn;
    end if;
    if (length(v_def) - length(replace(v_def, r.ancora, ''))) / length(r.ancora) <> 1 then
      raise exception 'Trecho de % não encontrado (ou repetido).', r.fn;
    end if;
    execute replace(v_def, r.ancora, r.novo);
  end loop;
end $$;
