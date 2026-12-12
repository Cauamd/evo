-- T3 (correções da vistoria): limites e módulos do plano valem no banco.
-- 1) Reativar produto ou cliente também respeita o limite do plano.
-- 2) O limite de usuários conta só membros ativos + convites pendentes.
-- 3) Módulo fora do plano: lê, mas não grava (erro 53400 com hint = chave do módulo).
--    Vale para estoque (ajuste, saldo inicial, contagem), compras, fornecedores e funil.

-- Funções auxiliares ------------------------------------------------------------------------------
-- Pode gravar no módulo: está ligado na empresa e o plano atual o inclui.
create or replace function public.module_writable(p_company uuid, p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.module_enabled(p_company, p_key) and public.module_level(p_company, p_key) is not null;
$$;

-- Usada nas escritas: módulo ligado mas fora do plano levanta 53400 (a tela abre o aviso de upgrade).
-- Módulo desligado devolve false: quem chama já tem a sua própria mensagem de "módulo desligado".
create or replace function public.require_module_writable(p_company uuid, p_key text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.module_enabled(p_company, p_key) then
    return false;
  end if;
  if public.module_level(p_company, p_key) is null then
    raise exception 'Este recurso não faz parte do seu plano. Faça upgrade para continuar.'
      using errcode = '53400', hint = p_key;
  end if;
  return true;
end;
$$;

revoke all on function public.module_writable(uuid, text), public.require_module_writable(uuid, text) from public, anon;
grant execute on function public.module_writable(uuid, text), public.require_module_writable(uuid, text) to authenticated;

-- Limites ------------------------------------------------------------------------------------------
create or replace function public.enforce_plan_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text := tg_argv[0];
  v_limit int;
  v_used bigint;
  v_inicio timestamptz;
begin
  v_limit := public.plan_limit(new.company_id, v_kind);
  if v_limit is null then
    return new;
  end if;
  if v_kind = 'products' then
    select count(*) into v_used from public.products where company_id = new.company_id and active;
  elsif v_kind = 'customers' then
    select count(*) into v_used from public.customers where company_id = new.company_id and active;
  elsif v_kind = 'sales' then
    v_inicio := date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
    select count(*) into v_used from public.sales
    where company_id = new.company_id and status <> 'canceled' and sold_at >= v_inicio;
  elsif v_kind = 'users' then
    select (select count(*) from public.company_members where company_id = new.company_id and active)
         + (select count(*) from public.company_invites
            where company_id = new.company_id and accepted_at is null and expires_at > now()) into v_used;
  end if;
  if v_used >= v_limit then
    raise exception 'Limite do plano atingido (% de %). Faça upgrade para continuar.', v_used, v_limit
      using errcode = '53400', hint = v_kind;
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_plan_limit() from public, anon, authenticated;

-- Reativar (active: false -> true) conta como um novo item.
create trigger products_plan_limit_reativar before update of active on public.products
  for each row when (old.active = false and new.active)
  execute function public.enforce_plan_limit('products');
create trigger customers_plan_limit_reativar before update of active on public.customers
  for each row when (old.active = false and new.active)
  execute function public.enforce_plan_limit('customers');

-- Funil: mudar a etapa do cliente é escrita do módulo Funil.
create or replace function public.customers_stage_plan()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_module_writable(new.company_id, 'funnel');
  return new;
end;
$$;
revoke all on function public.customers_stage_plan() from public, anon, authenticated;
create trigger customers_stage_plan before update of stage on public.customers
  for each row when (new.stage is distinct from old.stage)
  execute function public.customers_stage_plan();

-- Estoque e compras: cada função de escrita confere o módulo antes de gravar ------------------------
-- Mesmo método da migration de módulos: o corpo atual da função recebe uma linha a mais.
do $$
declare
  r record;
  v_def text;
  v_novo text;
  v_ancora text;
  v_extra text;
begin
  for r in
    select * from (values
      ('adjust_stock',
       'if not public.can_write(v_prod.company_id) or not public.can(v_prod.company_id, ''adjust_stock'') then',
       'perform public.require_module_writable(v_prod.company_id, ''stock'');'),
      ('set_initial_stock',
       'if p_quantity < 0 then',
       'perform public.require_module_writable(v_prod.company_id, ''stock'');'),
      ('create_purchase',
       'if not public.can_write(p_company) or not public.can_purchase(p_company) then',
       'perform public.require_module_writable(p_company, ''purchases'');'),
      ('receive_purchase',
       'if not public.can_write(v_pur.company_id) or not public.can_purchase(v_pur.company_id) then',
       'perform public.require_module_writable(v_pur.company_id, ''purchases'');'),
      ('set_purchase_paid',
       'if not public.can_write(v_pur.company_id) or not public.can_purchase(v_pur.company_id) then',
       'perform public.require_module_writable(v_pur.company_id, ''purchases'');'),
      ('cancel_purchase',
       'if not public.can_write(v_pur.company_id) or not public.can_purchase(v_pur.company_id) then',
       'perform public.require_module_writable(v_pur.company_id, ''purchases'');')
    ) as t(fn, ancora, extra)
  loop
    select pg_get_functiondef(p.oid) into v_def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = r.fn;
    if v_def is null then
      raise exception 'Função % não encontrada.', r.fn;
    end if;
    v_ancora := r.ancora;
    v_extra := r.extra;
    if (length(v_def) - length(replace(v_def, v_ancora, ''))) / length(v_ancora) <> 1 then
      raise exception 'Trecho esperado não encontrado (ou repetido) em %.', r.fn;
    end if;
    v_novo := replace(v_def, v_ancora, v_extra || E'\n  ' || v_ancora);
    execute v_novo;
  end loop;
end $$;

-- Fornecedores: cadastrar e alterar também é escrita do módulo Compras.
drop policy "suppliers: quem compra cadastra" on public.suppliers;
create policy "suppliers: quem compra cadastra" on public.suppliers
  for insert to authenticated
  with check (public.can_purchase(company_id) and public.can_write(company_id)
              and public.require_module_writable(company_id, 'purchases'));
drop policy "suppliers: quem compra altera" on public.suppliers;
create policy "suppliers: quem compra altera" on public.suppliers
  for update to authenticated
  using (public.can_purchase(company_id))
  with check (public.can_write(company_id) and public.require_module_writable(company_id, 'purchases'));
