-- T11 (COM-04): preço por fornecedor. Para um produto, o último custo pago a cada fornecedor, a data,
-- quantas compras houve e o menor custo já pago. Só quem pode ver custo, com o módulo Compras ligado.
-- Compra cancelada não conta.

create or replace function public.product_supplier_prices(p_product uuid)
returns table (
  supplier_id uuid,
  supplier_name text,
  last_cost_cents bigint,
  last_at date,
  purchases int,
  lowest_cost_cents bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company uuid;
begin
  select p.company_id into v_company from public.products p where p.id = p_product;
  if v_company is null or auth.uid() is null or not public.is_member(v_company) then
    raise exception 'Produto não encontrado.' using errcode = '42501';
  end if;
  if not public.can(v_company, 'see_costs') or not public.module_enabled(v_company, 'purchases') then
    raise exception 'Você não tem permissão para ver custos de compra.' using errcode = '42501';
  end if;

  return query
  with itens as (
    select pu.supplier_id, pi.unit_cost_cents, pu.purchased_at, pu.number
    from public.purchase_items pi
    join public.purchases pu on pu.id = pi.purchase_id
    where pi.product_id = p_product and pi.company_id = v_company and pu.status <> 'canceled'
  ),
  ultimo as (
    select distinct on (i.supplier_id) i.supplier_id, i.unit_cost_cents, i.purchased_at
    from itens i
    order by i.supplier_id, i.purchased_at desc, i.number desc
  ),
  total as (
    select i.supplier_id, count(*)::int as n, min(i.unit_cost_cents) as menor
    from itens i group by i.supplier_id
  )
  select u.supplier_id, coalesce(s.name, 'Sem fornecedor'), u.unit_cost_cents, u.purchased_at, t.n, t.menor
  from ultimo u
  join total t on t.supplier_id is not distinct from u.supplier_id
  left join public.suppliers s on s.id = u.supplier_id
  order by u.purchased_at desc, coalesce(s.name, '');
end;
$$;
revoke all on function public.product_supplier_prices(uuid) from public, anon;
grant execute on function public.product_supplier_prices(uuid) to authenticated;
