-- Auditoria da regra "Venda sem estoque" (issue #116).
-- A regra mora em companies.settings -> 'stock_policy' ('warn' padrão ou 'block'). O gatilho
-- audit_permissions só olha settings.permissions, então trocar a regra não deixava rastro.
-- Aqui: gatilho próprio, que compara o valor efetivo (ausente = 'warn', como em public.stock_policy)
-- e só registra quando a regra de fato muda.

create or replace function public.audit_stock_policy()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_before text := case when old.settings ->> 'stock_policy' = 'block' then 'block' else 'warn' end;
  v_after text := case when new.settings ->> 'stock_policy' = 'block' then 'block' else 'warn' end;
begin
  if v_before is distinct from v_after then
    perform public.audit_write(new.id, 'settings.stock_policy',
      jsonb_build_object('before', v_before, 'after', v_after));
  end if;
  return new;
end;
$$;

create trigger audit_stock_policy after update of settings on public.companies
  for each row execute function public.audit_stock_policy();

revoke all on function public.audit_stock_policy() from public, anon, authenticated;
