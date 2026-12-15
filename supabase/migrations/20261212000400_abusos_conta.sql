-- T4 (correções da vistoria): abusos de conta.
-- 1) Até 5 empresas por pessoa (como dona).
-- 2) O teste grátis de 14 dias é só da 1ª empresa criada pela pessoa; as outras nascem no Essencial.
-- 3) Convites: 10 por hora por empresa e o mesmo e-mail no máximo a cada 10 minutos.

-- Limite de empresas: a função atual recebe uma checagem a mais (mesmo método da migration de módulos).
do $$
declare
  v_def text;
  v_ancora text := 'v_mods := coalesce(p_modules, array[''customers'', ''products'', ''stock'', ''sales'', ''customer_history'']);';
  v_extra text := E'if (select count(*) from public.company_members where user_id = v_uid and role = ''owner'') >= 5 then\n'
    || E'    raise exception ''Você já tem 5 empresas. Esse é o limite por pessoa.'' using errcode = ''54000'';\n'
    || E'  end if;\n\n  ';
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'create_company';
  if v_def is null or (length(v_def) - length(replace(v_def, v_ancora, ''))) / length(v_ancora) <> 1 then
    raise exception 'Trecho esperado não encontrado em create_company.';
  end if;
  execute replace(v_def, v_ancora, v_extra || v_ancora);
end $$;

-- Teste grátis só na primeira empresa de quem cria. As outras começam no Essencial, sem vencimento.
create or replace function public.subscriptions_start_trial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.created_by is not null and exists (
    select 1 from public.companies c where c.created_by = new.created_by and c.id <> new.id
  ) then
    insert into public.subscriptions (company_id, status, plan)
    values (new.id, 'active', 'essencial')
    on conflict (company_id) do nothing;
  else
    insert into public.subscriptions (company_id, status, trial_ends_at)
    values (new.id, 'trial', (now() at time zone 'America/Sao_Paulo')::date + 14)
    on conflict (company_id) do nothing;
  end if;
  return new;
end;
$$;

-- Envios de convite (só o servidor lê e grava, pela função abaixo).
create table public.invite_sends (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  email text not null check (email = lower(btrim(email))),
  sent_at timestamptz not null default now()
);
create index invite_sends_company_idx on public.invite_sends (company_id, sent_at desc);
create index invite_sends_email_idx on public.invite_sends (company_id, email, sent_at desc);
alter table public.invite_sends enable row level security;
revoke all on public.invite_sends from public, anon, authenticated;

-- Registra um envio de convite ou recusa (erro 54000 com a mensagem em português).
create or replace function public.register_invite_send(p_company uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') then
    raise exception 'Só o dono da empresa pode convidar.' using errcode = '42501';
  end if;
  if position('@' in v_email) < 2 then
    raise exception 'Digite um e-mail válido, ex.: pessoa@email.com' using errcode = '22023';
  end if;
  -- Dois pedidos ao mesmo tempo da mesma empresa esperam um pelo outro.
  perform pg_advisory_xact_lock(hashtextextended(p_company::text, 7));
  delete from public.invite_sends where company_id = p_company and sent_at < now() - interval '1 day';
  if (select count(*) from public.invite_sends where company_id = p_company and sent_at > now() - interval '1 hour') >= 10 then
    raise exception 'Você já enviou 10 convites na última hora. Tente de novo mais tarde.' using errcode = '54000';
  end if;
  if exists (select 1 from public.invite_sends where company_id = p_company and email = v_email and sent_at > now() - interval '10 minutes') then
    raise exception 'Este e-mail já recebeu um convite há pouco. Espere 10 minutos para reenviar.' using errcode = '54000';
  end if;
  insert into public.invite_sends (company_id, email) values (p_company, v_email);
end;
$$;
revoke all on function public.register_invite_send(uuid, text) from public, anon;
grant execute on function public.register_invite_send(uuid, text) to authenticated;
