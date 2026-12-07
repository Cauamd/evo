-- Dados de exemplo para desenvolvimento local (roda no `supabase db reset`; nunca vai para produção).
-- Entra com demo@evo.local / senha-boa-123: dona da "Loja Exemplo", com camiseta, boné, caneca e
-- ecobag, dois clientes e duas vendas. O início guiado já vem concluído.

do $$
declare
  v_user uuid := '00000000-0000-4000-a000-00000000d0e0';
  v_company uuid;
  v_cat_roupa uuid;
  v_cat_casa uuid;
  v_camiseta uuid;
  v_bone uuid;
  v_caneca uuid;
  v_ecobag uuid;
  v_ana uuid;
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated', 'demo@evo.local',
          extensions.crypt('senha-boa-123', extensions.gen_salt('bf')), now(),
          '{"provider": "email", "providers": ["email"]}',
          '{"name": "Dona Demo", "business": "Loja Exemplo", "phone": "14991121573"}',
          now(), now(), '', '', '', '');
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (v_user::text, v_user, jsonb_build_object('sub', v_user::text, 'email', 'demo@evo.local', 'email_verified', true),
          'email', now(), now(), now());

  -- As funções do banco leem quem chama pelo JWT.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_user, 'role', 'authenticated')::text, true);

  v_company := public.create_company('Loja Exemplo', null, 'commerce');
  update public.companies set phone = '14991121573', email = 'demo@evo.local' where id = v_company;
  perform public.finish_onboarding(v_company);

  insert into public.categories (company_id, name, kind) values (v_company, 'Roupas', 'product') returning id into v_cat_roupa;
  insert into public.categories (company_id, name, kind) values (v_company, 'Casa', 'product') returning id into v_cat_casa;

  insert into public.products (company_id, kind, name, sku, category_id, unit, price_cents, cost_cents, min_stock)
  values (v_company, 'product', 'Camiseta básica', 'CAM-01', v_cat_roupa, 'un', 5990, 2500, 5) returning id into v_camiseta;
  insert into public.products (company_id, kind, name, sku, category_id, unit, price_cents, cost_cents, min_stock)
  values (v_company, 'product', 'Boné', 'BON-01', v_cat_roupa, 'un', 4500, 1800, 3) returning id into v_bone;
  insert into public.products (company_id, kind, name, sku, category_id, unit, price_cents, cost_cents, min_stock)
  values (v_company, 'product', 'Caneca', 'CAN-01', v_cat_casa, 'un', 3500, 1200, 4) returning id into v_caneca;
  insert into public.products (company_id, kind, name, sku, category_id, unit, price_cents, cost_cents, min_stock)
  values (v_company, 'product', 'Ecobag', 'ECO-01', v_cat_casa, 'un', 2500, 900, 5) returning id into v_ecobag;

  perform public.set_initial_stock(v_camiseta, 20);
  perform public.set_initial_stock(v_bone, 8);
  perform public.set_initial_stock(v_caneca, 12);
  perform public.set_initial_stock(v_ecobag, 4);

  insert into public.customers (company_id, name, phone, email, address, stage)
  values (v_company, 'Ana Lima', '14991121573', 'ana@exemplo.com', '{"city": "Marília", "state": "SP"}', 'done')
  returning id into v_ana;
  insert into public.customers (company_id, name, phone, stage)
  values (v_company, 'Bruno Souza', '14998765432', 'talking');

  perform public.create_sale(v_company, jsonb_build_object(
    'customer_id', v_ana,
    'items', jsonb_build_array(
      jsonb_build_object('product_id', v_camiseta, 'quantity', 2, 'unit_price_cents', 5990),
      jsonb_build_object('product_id', v_caneca, 'quantity', 1, 'unit_price_cents', 3500)),
    'payments', jsonb_build_array(jsonb_build_object('method', 'pix', 'amount_cents', 15480))));

  perform public.create_sale(v_company, jsonb_build_object(
    'items', jsonb_build_array(jsonb_build_object('product_id', v_ecobag, 'quantity', 1, 'unit_price_cents', 2500)),
    'payments', jsonb_build_array(jsonb_build_object('method', 'cash', 'amount_cents', 2500, 'received_cents', 5000))));

  perform set_config('request.jwt.claims', '', true);
end;
$$;
