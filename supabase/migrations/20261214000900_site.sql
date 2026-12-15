-- F4 T10: Meu site (landing page do negócio).
-- Básica (plano Completo): modelo, nome, frase, sobre, destaques, horário, endereço e WhatsApp.
-- Intermediária (Deluxe, recurso 'landing-dominio'): galeria, mapa, formulário de contato e SEO.
-- Domínio próprio e "Completa" (vitrine e pedido) ficam fora: aparecem como "em breve".

create table public.sites (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null unique references public.companies (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$' and slug !~ '--'),
  model text not null default 'aurora' check (model in ('aurora', 'noturno', 'feira', 'salao', 'oficina', 'sabor')),
  content jsonb not null default '{}'::jsonb,
  published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create trigger sites_updated_at before update on public.sites for each row execute function public.set_updated_at();
alter table public.sites enable row level security;
create policy "sites: membros leem" on public.sites for select to authenticated using (public.is_member(company_id));
grant select on public.sites to authenticated;

create table public.site_leads (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  site_id uuid not null references public.sites (id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 80),
  phone text not null check (length(phone) between 10 and 13),
  message text not null check (length(btrim(message)) between 1 and 600),
  ip_hash text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index site_leads_company_idx on public.site_leads (company_id, created_at desc);
create index site_leads_site_idx on public.site_leads (site_id, created_at desc);
alter table public.site_leads enable row level security;
create policy "site_leads: dono e quem vê clientes" on public.site_leads for select to authenticated
  using (public.is_member(company_id) and public.can_screen(company_id, 'customers', 'view'));
grant select (id, company_id, site_id, name, phone, message, read_at, created_at) on public.site_leads to authenticated;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('stock_low', 'receivable_due', 'subscription', 'birthday', 'customer_idle', 'charge_paid', 'reminder_due', 'site_lead'));

-- Endereços que não podem virar apelido de site.
create or replace function public.site_slug_reserved(p_slug text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_slug = any (array['admin', 'api', 'app', 'evo', 'login', 'cadastro', 'site', 'sites', 'suporte', 'ajuda',
    'planos', 'termos', 'privacidade', 'www', 'static', 'public', 'novo', 'editar']);
$$;

-- Limpa o conteúdo: só os campos conhecidos, nos tamanhos certos; os da Intermediária só com o plano.
create or replace function public.site_clean_content(p_company uuid, c jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_inter boolean := public.plan_allows(p_company, 'landing-dominio');
  v_feat jsonb;
  v_gal jsonb;
  seo jsonb := coalesce(c -> 'seo', '{}'::jsonb);
begin
  if jsonb_typeof(coalesce(c, '{}'::jsonb)) <> 'object' or jsonb_typeof(seo) <> 'object' then
    raise exception 'Conteúdo do site inválido.' using errcode = '22023';
  end if;
  if length(coalesce(c ->> 'name', '')) > 60 or length(coalesce(c ->> 'slogan', '')) > 80
     or length(coalesce(c ->> 'about', '')) > 400 or length(coalesce(c ->> 'hours', '')) > 120
     or length(coalesce(c ->> 'address', '')) > 160 or length(coalesce(seo ->> 'title', '')) > 60
     or length(coalesce(seo ->> 'description', '')) > 160 then
    raise exception 'Algum texto passou do tamanho máximo.' using errcode = '22023';
  end if;
  if coalesce(regexp_replace(c ->> 'whatsapp', '\D', '', 'g'), '') !~ '^(|[0-9]{10,13})$' then
    raise exception 'WhatsApp com DDD, só números.' using errcode = '22023';
  end if;

  -- Destaques: até 8 produtos ativos desta empresa.
  select coalesce(jsonb_agg(p.id order by x.ord), '[]'::jsonb) into v_feat
  from jsonb_array_elements_text(case when jsonb_typeof(c -> 'featured') = 'array' then c -> 'featured' else '[]'::jsonb end) with ordinality x(v, ord)
  join public.products p on p.id::text = x.v and p.company_id = p_company and p.active
  where x.ord <= 8;

  -- Galeria: até 12 fotos do bucket do site, na pasta da empresa.
  select coalesce(jsonb_agg(x.v order by x.ord), '[]'::jsonb) into v_gal
  from jsonb_array_elements_text(case when v_inter and jsonb_typeof(c -> 'gallery') = 'array' then c -> 'gallery' else '[]'::jsonb end) with ordinality x(v, ord)
  where x.ord <= 12 and x.v ~ ('/storage/v1/object/public/site-images/' || p_company::text || '/[A-Za-z0-9._-]+$');

  return jsonb_build_object(
    'name', btrim(coalesce(c ->> 'name', '')),
    'slogan', btrim(coalesce(c ->> 'slogan', '')),
    'about', btrim(coalesce(c ->> 'about', '')),
    'featured', v_feat,
    'hours', btrim(coalesce(c ->> 'hours', '')),
    'address', btrim(coalesce(c ->> 'address', '')),
    'whatsapp', coalesce(regexp_replace(c ->> 'whatsapp', '\D', '', 'g'), ''),
    'gallery', v_gal,
    'show_map', v_inter and coalesce((c ->> 'show_map')::boolean, false),
    'contact_form', v_inter and coalesce((c ->> 'contact_form')::boolean, false),
    'seo', case when v_inter then jsonb_build_object('title', btrim(coalesce(seo ->> 'title', '')), 'description', btrim(coalesce(seo ->> 'description', ''))) else '{}'::jsonb end
  );
end;
$$;

create or replace function public.save_site(p_company uuid, p_slug text, p_model text, p_content jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_site public.sites;
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') or not public.can_write(p_company) then
    raise exception 'Só o dono mexe no site.' using errcode = '42501';
  end if;
  if not public.plan_allows(p_company, 'landing-basica') then
    raise exception 'O site do negócio faz parte dos planos Completo e Deluxe.' using errcode = '53400', hint = 'landing-basica';
  end if;
  if v_slug !~ '^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$' or v_slug ~ '--' or public.site_slug_reserved(v_slug) then
    raise exception 'Escolha um endereço com 3 a 40 letras, números ou hífens.' using errcode = '22023';
  end if;
  if exists (select 1 from public.sites s where s.slug = v_slug and s.company_id <> p_company) then
    raise exception 'Esse endereço já está em uso. Tente outro.' using errcode = '23505';
  end if;
  if coalesce(p_model, '') not in ('aurora', 'noturno', 'feira', 'salao', 'oficina', 'sabor') then
    raise exception 'Modelo inválido.' using errcode = '22023';
  end if;

  insert into public.sites (company_id, slug, model, content)
  values (p_company, v_slug, p_model, public.site_clean_content(p_company, p_content))
  on conflict (company_id) do update set slug = excluded.slug, model = excluded.model, content = excluded.content
  returning * into v_site;
  return jsonb_build_object('id', v_site.id, 'slug', v_site.slug, 'content', v_site.content);
end;
$$;

create or replace function public.set_site_published(p_company uuid, p_published boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_role(p_company, 'owner') or not public.can_write(p_company) then
    raise exception 'Só o dono mexe no site.' using errcode = '42501';
  end if;
  if p_published and not public.plan_allows(p_company, 'landing-basica') then
    raise exception 'O site do negócio faz parte dos planos Completo e Deluxe.' using errcode = '53400', hint = 'landing-basica';
  end if;
  update public.sites set published = p_published, published_at = case when p_published then now() else published_at end
  where company_id = p_company;
  if not found then
    raise exception 'Salve o site antes de publicar.' using errcode = 'P0002';
  end if;
  perform public.audit_write(p_company, case when p_published then 'site.publish' else 'site.unpublish' end, '{}'::jsonb);
end;
$$;

create or replace function public.mark_site_leads_read(p_company uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_member(p_company) or not public.can_screen(p_company, 'customers', 'view') then
    raise exception 'Seu acesso não libera os contatos do site.' using errcode = '42501';
  end if;
  update public.site_leads set read_at = now() where company_id = p_company and read_at is null;
end;
$$;

-- Página pública: só o que o site mostra. Null se não existe, não está publicado ou o plano não deixa.
create or replace function public.public_site(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_site public.sites;
  v_comp public.companies;
begin
  select * into v_site from public.sites where slug = lower(btrim(coalesce(p_slug, ''))) and published;
  if not found then
    return null;
  end if;
  select * into v_comp from public.companies where id = v_site.company_id;
  if v_comp.deletion_scheduled_for is not null or not public.plan_allows(v_comp.id, 'landing-basica') then
    return null;
  end if;
  return jsonb_build_object(
    'slug', v_site.slug,
    'model', v_site.model,
    'company_name', v_comp.name,
    'company_logo_url', v_comp.logo_url,
    'brand', public.company_public_brand(v_comp.id),
    -- Recursos da Intermediária somem se o plano baixou.
    'content', case when public.plan_allows(v_comp.id, 'landing-dominio') then v_site.content
                    else v_site.content - 'gallery' - 'seo' || jsonb_build_object('show_map', false, 'contact_form', false) end,
    'products', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'price_cents', p.price_cents, 'photo_url', p.photo_url) order by x.ord)
      from jsonb_array_elements_text(coalesce(v_site.content -> 'featured', '[]'::jsonb)) with ordinality x(v, ord)
      join public.products p on p.id::text = x.v and p.company_id = v_comp.id and p.active), '[]'::jsonb)
  );
end;
$$;

-- Formulário de contato. O IP só vale se vier do servidor do site (chave do Vault, como no orçamento).
-- Limites: 3 por hora do mesmo IP e 30 por hora por site.
create or replace function public.submit_site_lead(p_slug text, p_name text, p_phone text, p_message text, p_ip text default null, p_server_key text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_site public.sites;
  v_key text;
  v_hash text;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_lead uuid;
begin
  select * into v_site from public.sites where slug = lower(btrim(coalesce(p_slug, ''))) and published;
  if not found or not public.plan_allows(v_site.company_id, 'landing-dominio') or not coalesce((v_site.content ->> 'contact_form')::boolean, false) then
    raise exception 'Este site não recebe mensagens.' using errcode = 'P0002';
  end if;
  if length(btrim(coalesce(p_name, ''))) not between 2 and 80 or length(v_phone) not between 10 and 13
     or length(btrim(coalesce(p_message, ''))) not between 1 and 600 then
    raise exception 'Confira nome, WhatsApp com DDD e a mensagem.' using errcode = '22023';
  end if;

  if to_regclass('vault.decrypted_secrets') is not null then
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into v_key using 'quote_decide_key';
  end if;
  if v_key is not null and p_server_key is not null and p_server_key = v_key and nullif(btrim(p_ip), '') is not null then
    v_hash := encode(extensions.digest(v_site.id::text || ':' || btrim(p_ip), 'sha256'), 'hex');
    if (select count(*) from public.site_leads l where l.ip_hash = v_hash and l.created_at > now() - interval '1 hour') >= 3 then
      raise exception 'Muitas mensagens seguidas. Tente de novo mais tarde.' using errcode = '53400';
    end if;
  end if;
  if (select count(*) from public.site_leads l where l.site_id = v_site.id and l.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Muitas mensagens seguidas. Tente de novo mais tarde.' using errcode = '53400';
  end if;

  insert into public.site_leads (company_id, site_id, name, phone, message, ip_hash)
  values (v_site.company_id, v_site.id, btrim(p_name), v_phone, btrim(p_message), v_hash)
  returning id into v_lead;
  insert into public.notifications (company_id, kind, dedupe_key, title, ref_id)
  values (v_site.company_id, 'site_lead', 'site_lead:' || v_lead, left('Mensagem pelo site: ' || btrim(p_name), 200), v_lead);
end;
$$;

-- Fotos da galeria (Storage): pasta = id da empresa, só o dono envia.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "site-images: dono envia" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'site-images' and public.has_role(public.storage_company(name), 'owner')
              and public.plan_allows(public.storage_company(name), 'landing-dominio'));
create policy "site-images: dono apaga" on storage.objects
  for delete to authenticated
  using (bucket_id = 'site-images' and public.has_role(public.storage_company(name), 'owner'));

revoke all on function public.site_slug_reserved(text) from public, anon;
revoke all on function public.site_clean_content(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.save_site(uuid, text, text, jsonb) from public, anon;
revoke all on function public.set_site_published(uuid, boolean) from public, anon;
revoke all on function public.mark_site_leads_read(uuid) from public, anon;
revoke all on function public.public_site(text) from public;
revoke all on function public.submit_site_lead(text, text, text, text, text, text) from public;
grant execute on function public.save_site(uuid, text, text, jsonb), public.set_site_published(uuid, boolean),
  public.mark_site_leads_read(uuid) to authenticated;
grant execute on function public.public_site(text), public.submit_site_lead(text, text, text, text, text, text) to anon, authenticated;
