-- B1 (teste do app): produto em unidade contável (un, cx, pct, g, ml) só recebe quantidade inteira
-- em entrada, ajuste, saldo inicial, compra, item de venda e item de orçamento. A contagem pode ter
-- diferença fracionada só para corrigir um saldo antigo fracionado: o saldo final precisa ser inteiro.
-- A baixa da ficha técnica (movimento 'sale' de insumo) e os estornos não entram: insumo pode ser
-- consumido em fração, e um saldo antigo fracionado precisa poder ser desfeito.

create or replace function public.unit_is_whole(p_unit text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_unit, 'un') in ('un', 'g', 'ml', 'cx', 'pct');
$$;

create or replace function public.check_whole_quantity()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_unit text;
  v_saldo numeric;
begin
  if new.product_id is null then
    return new;
  end if;
  select unit into v_unit from public.products where id = new.product_id;
  if not public.unit_is_whole(v_unit) then
    return new;
  end if;
  if tg_table_name = 'stock_movements' then
    if new.kind not in ('initial', 'entry', 'adjustment', 'purchase') then
      return new;
    end if;
    if new.reason = 'count' then
      select coalesce(quantity, 0) into v_saldo from public.stock_levels where product_id = new.product_id;
      if trunc(coalesce(v_saldo, 0) + new.quantity) <> coalesce(v_saldo, 0) + new.quantity then
        raise exception 'Este produto é contado em unidades inteiras. Use um número sem vírgula.' using errcode = '22023';
      end if;
      return new;
    end if;
  end if;
  if trunc(new.quantity) <> new.quantity then
    raise exception 'Este produto é contado em unidades inteiras. Use um número sem vírgula.' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger stock_movements_quantidade_inteira
  before insert on public.stock_movements
  for each row execute function public.check_whole_quantity();

create trigger purchase_items_quantidade_inteira
  before insert or update of quantity, product_id on public.purchase_items
  for each row execute function public.check_whole_quantity();

create trigger sale_items_quantidade_inteira
  before insert on public.sale_items
  for each row execute function public.check_whole_quantity();

create trigger quote_items_quantidade_inteira
  before insert or update of quantity, product_id on public.quote_items
  for each row execute function public.check_whole_quantity();
