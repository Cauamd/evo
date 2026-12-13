-- B5 (teste do app): o registro de alterações mostrava "Tirou 1.5 do estoque", sem unidade.
-- O ajuste de estoque passa a guardar também o nome e a unidade do produto no detalhe, para a
-- tela escrever "Tirou 1,5 kg de Arroz do estoque". Registros antigos continuam como estão.

create or replace function public.audit_stock_adjust()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
  v_unit text;
begin
  select name, unit into v_name, v_unit from public.products where id = new.product_id;
  perform public.audit_write(new.company_id, 'stock.adjust',
    jsonb_build_object('product_id', new.product_id, 'name', v_name, 'unit', v_unit, 'quantity', new.quantity,
                       'kind', new.kind, 'reason', new.reason, 'note', new.note));
  return new;
end;
$$;
