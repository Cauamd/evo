-- F4 T9: marca própria (Deluxe). Cores, tema, fonte, cantos, densidade e dados do recibo.
-- O logo continua em `companies.logo_url` (bucket `company-logos`, só o dono envia).
-- A marca só vale com o recurso 'marca-propria' no plano; fora dele, o sistema usa o padrão Evo.

alter table public.companies add column brand jsonb not null default '{}'::jsonb;

-- Só por função (a coluna não entra no grant de update).
create or replace function public.set_company_brand(p_company uuid, p_brand jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b jsonb := coalesce(p_brand, '{}'::jsonb);
  biz jsonb := coalesce(p_brand -> 'business', '{}'::jsonb);
  v jsonb;
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') or not public.can_write(p_company) then
    raise exception 'Só o dono muda a marca.' using errcode = '42501';
  end if;
  if not public.plan_allows(p_company, 'marca-propria') then
    raise exception 'A marca própria faz parte do plano Deluxe.' using errcode = '53400', hint = 'marca-propria';
  end if;
  if jsonb_typeof(b) <> 'object' or jsonb_typeof(biz) <> 'object' then
    raise exception 'Marca inválida.' using errcode = '22023';
  end if;
  if coalesce(b ->> 'primary', '') !~* '^#[0-9a-f]{6}$' or coalesce(b ->> 'secondary', '') !~* '^#[0-9a-f]{6}$' then
    raise exception 'Use cores no formato #RRGGBB.' using errcode = '22023';
  end if;
  if coalesce(b ->> 'theme', '') not in ('evo', 'claro', 'escuro')
     or coalesce(b ->> 'font', '') not in ('evo', 'serifa', 'arredondada')
     or coalesce(b ->> 'corners', '') not in ('arredondado', 'reto')
     or coalesce(b ->> 'density', '') not in ('confortavel', 'compacta') then
    raise exception 'Confira tema, fonte, cantos e densidade.' using errcode = '22023';
  end if;
  if length(coalesce(b ->> 'business_name', '')) > 40
     or length(coalesce(biz ->> 'doc', '')) > 18
     or length(coalesce(biz ->> 'address', '')) > 120
     or length(coalesce(biz ->> 'phone', '')) > 20
     or length(coalesce(biz ->> 'receipt_footer', '')) > 120
     or length(coalesce(biz ->> 'thanks', '')) > 160 then
    raise exception 'Algum texto passou do tamanho máximo.' using errcode = '22023';
  end if;

  v := jsonb_build_object(
    'primary', lower(b ->> 'primary'),
    'secondary', lower(b ->> 'secondary'),
    'theme', b ->> 'theme',
    'font', b ->> 'font',
    'corners', b ->> 'corners',
    'density', b ->> 'density',
    'business_name', btrim(coalesce(b ->> 'business_name', '')),
    'business', jsonb_build_object(
      'doc', btrim(coalesce(biz ->> 'doc', '')),
      'address', btrim(coalesce(biz ->> 'address', '')),
      'phone', btrim(coalesce(biz ->> 'phone', '')),
      'receipt_footer', btrim(coalesce(biz ->> 'receipt_footer', '')),
      'thanks', btrim(coalesce(biz ->> 'thanks', ''))
    )
  );
  update public.companies set brand = v, updated_at = now() where id = p_company;
  perform public.audit_write(p_company, 'brand.update', jsonb_build_object('primary', v ->> 'primary', 'theme', v ->> 'theme'));
  return v;
end;
$$;

-- Volta ao padrão Evo (apaga a marca). Liberado mesmo fora do plano, para quem rebaixou.
create or replace function public.reset_company_brand(p_company uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') or not public.can_write(p_company) then
    raise exception 'Só o dono muda a marca.' using errcode = '42501';
  end if;
  update public.companies set brand = '{}'::jsonb, updated_at = now() where id = p_company;
  perform public.audit_write(p_company, 'brand.reset', '{}'::jsonb);
end;
$$;

-- O que as páginas públicas (recibo e orçamento) mostram da marca. Null fora do plano.
create or replace function public.company_public_brand(p_company uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when c.brand ? 'primary' and public.plan_allows(c.id, 'marca-propria') then
      jsonb_build_object(
        'primary', c.brand ->> 'primary',
        'secondary', c.brand ->> 'secondary',
        'font', c.brand ->> 'font',
        'corners', c.brand ->> 'corners',
        'business_name', nullif(c.brand ->> 'business_name', ''),
        'doc', nullif(c.brand -> 'business' ->> 'doc', ''),
        'address', nullif(c.brand -> 'business' ->> 'address', ''),
        'phone', nullif(c.brand -> 'business' ->> 'phone', ''),
        'receipt_footer', nullif(c.brand -> 'business' ->> 'receipt_footer', ''),
        'thanks', nullif(c.brand -> 'business' ->> 'thanks', '')
      )
  end
  from public.companies c
  where c.id = p_company;
$$;

-- Recibo e orçamento públicos passam a levar a marca.
do $patch$
declare
  f text;
  v_def text;
  v_novo text;
begin
  foreach f in array array['public.public_receipt(text)', 'public.public_quote(text)'] loop
    v_def := pg_get_functiondef(f::regprocedure);
    v_novo := regexp_replace(v_def, '''company_logo_url'', v_comp\.logo_url,', '''company_logo_url'', v_comp.logo_url, ''brand'', public.company_public_brand(v_comp.id),');
    if v_novo = v_def then
      raise exception '%: logo não encontrado', f;
    end if;
    execute v_novo;
  end loop;
end;
$patch$;

revoke all on function public.set_company_brand(uuid, jsonb) from public, anon;
revoke all on function public.reset_company_brand(uuid) from public, anon;
revoke all on function public.company_public_brand(uuid) from public, anon, authenticated;
grant execute on function public.set_company_brand(uuid, jsonb) to authenticated;
grant execute on function public.reset_company_brand(uuid) to authenticated;
