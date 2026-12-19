-- Equipe (web): total vendido por pessoa no mês, para mostrar a comissão antes de preparar o pagamento.
-- Só leitura e só para o dono (payroll_guard). Mesmo recorte de prepare_payroll_payment.
create or replace function public.seller_sales(p_company uuid, p_period text)
returns table (employee_id uuid, total_cents bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.payroll_guard(p_company);
  if p_period !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    raise exception 'Período inválido.' using errcode = '22023';
  end if;
  return query
  select s.seller_id, sum(s.total_cents)::bigint
  from public.sales s
  where s.company_id = p_company and s.seller_id is not null and s.status = 'confirmed'
    and s.sold_at >= (p_period || '-01')::date::timestamp at time zone 'America/Sao_Paulo'
    and s.sold_at < ((p_period || '-01')::date + interval '1 month')::timestamp at time zone 'America/Sao_Paulo'
  group by s.seller_id;
end;
$$;
revoke execute on function public.seller_sales(uuid, text) from public, anon;
grant execute on function public.seller_sales(uuid, text) to authenticated;
