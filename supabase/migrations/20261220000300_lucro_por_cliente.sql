-- Custo total do que cada cliente comprou (web: lucro na lista de clientes e no funil).
-- Mesmas regras de sale_costs: só quem pode ver custo, com Vendas e Histórico ligados.
create or replace function public.customer_costs(p_company uuid)
returns table (customer_id uuid, cost_cents bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select s.customer_id, sum(round(i.quantity * i.unit_cost_cents))::bigint
  from public.sales s
  join public.sale_items i on i.sale_id = s.id
  where s.company_id = p_company
    and s.status = 'confirmed'
    and s.customer_id is not null
    and public.can(p_company, 'see_costs')
    and public.module_enabled(p_company, 'sales')
    and public.module_enabled(p_company, 'customer_history')
  group by s.customer_id;
$$;
revoke all on function public.customer_costs(uuid) from public, anon;
grant execute on function public.customer_costs(uuid) to authenticated;
