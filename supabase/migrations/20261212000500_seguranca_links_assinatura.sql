-- T5 (correções da vistoria): segurança dos links públicos e da assinatura.
-- 1) decide_quote só confia no IP enviado pelo servidor do site se a chave do servidor conferir
--    com o segredo `quote_decide_key` do Supabase Vault. Sem a chave, o IP fica "não verificado".
--    (antes: qualquer pessoa chamava o RPC com o IP que quisesse.)
-- 2) subscriptions: o cliente deixa de ler price_cents e notes (o valor vai por my_subscription, só para o dono).

drop function public.decide_quote(text, boolean, text);

create or replace function public.decide_quote(
  p_code text,
  p_approve boolean,
  p_ip text default null,
  p_server_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q public.quotes;
  v_ip text;
  v_key text;
begin
  if p_code is null or length(p_code) <> 64 then
    raise exception 'Orçamento não encontrado.' using errcode = 'P0002';
  end if;
  select * into v_q from public.quotes where public_code = p_code and status <> 'draft' for update;
  if not found then
    raise exception 'Orçamento não encontrado.' using errcode = 'P0002';
  end if;
  if public.quote_effective_status(v_q.status, v_q.valid_until) = 'expired' then
    raise exception 'Este orçamento venceu. Peça um novo ao vendedor.' using errcode = '22023';
  end if;
  if v_q.status <> 'sent' then
    -- Repetir a mesma decisão é inofensivo; trocar depois de decidido não.
    if (v_q.status = 'approved' and p_approve) or (v_q.status = 'declined' and not p_approve) then
      return jsonb_build_object('status', v_q.status);
    end if;
    raise exception 'Este orçamento já foi respondido.' using errcode = '22023';
  end if;

  -- O IP só vale se vier do servidor do site: a chave dele precisa bater com a do Vault.
  if to_regclass('vault.decrypted_secrets') is not null then
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1'
      into v_key using 'quote_decide_key';
  end if;
  if v_key is not null and p_server_key is not null and p_server_key = v_key then
    v_ip := coalesce(nullif(btrim(p_ip), ''), 'desconhecido');
  else
    v_ip := 'não verificado';
  end if;

  update public.quotes
    set status = case when p_approve then 'approved' else 'declined' end, decided_at = now(), decided_ip = left(btrim(v_ip), 64)
  where id = v_q.id;
  insert into public.audit_logs (company_id, user_id, action, detail)
  values (v_q.company_id, null, case when p_approve then 'quote_approved' else 'quote_declined' end,
          jsonb_build_object('quote', v_q.number, 'ip', left(btrim(v_ip), 64)));
  return jsonb_build_object('status', case when p_approve then 'approved' else 'declined' end);
end;
$$;
revoke all on function public.decide_quote(text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.decide_quote(text, boolean, text, text) to anon, authenticated;

-- Assinatura: o cliente lê só as colunas sem valor e sem anotações internas.
revoke select on public.subscriptions from public, anon, authenticated;
grant select (company_id, status, trial_ends_at, paid_until, plan, billing_cycle,
              requested_plan, requested_cycle, requested_at, created_at, updated_at)
  on public.subscriptions to authenticated;
