// Convida um funcionário por e-mail. Só o dono da empresa consegue (a checagem é do banco, via RLS).
//
// 1. Grava o convite em company_invites com o JWT de quem chamou (RLS: só dono insere).
// 2. Se o e-mail ainda não tem conta, o Supabase Auth manda o convite por e-mail; a pessoa define a
//    senha em /nova-senha e vê o convite pendente ao entrar.
// 3. Se já tem conta, o Supabase não envia e-mail; ela vê o convite pendente ao entrar.
//
// A service_role só existe aqui, no servidor, e só para enviar o convite de conta nova.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);

  const authorization = req.headers.get('Authorization');
  if (!authorization) return json({ error: 'Entre na sua conta para convidar.' }, 401);

  let body: { company_id?: unknown; email?: unknown; redirect_to?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Pedido inválido.' }, 400);
  }
  const companyId = typeof body.company_id === 'string' ? body.company_id : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const redirectTo = typeof body.redirect_to === 'string' ? body.redirect_to : undefined;
  if (!UUID.test(companyId)) return json({ error: 'Empresa inválida.' }, 400);
  if (!EMAIL.test(email) || email.length > 200) return json({ error: 'Digite um e-mail válido, ex.: pessoa@email.com' }, 400);

  const url = Deno.env.get('SUPABASE_URL')!;
  const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });

  const { data: auth } = await userClient.auth.getUser();
  if (!auth.user) return json({ error: 'Sua sessão venceu. Entre de novo.' }, 401);
  if (email === (auth.user.email ?? '').toLowerCase()) return json({ error: 'Você já faz parte da empresa.' }, 400);

  // Limites de abuso: 10 convites por hora por empresa e o mesmo e-mail só a cada 10 minutos.
  const { error: erroLimite } = await userClient.rpc('register_invite_send', { p_company: companyId, p_email: email });
  if (erroLimite) {
    if (erroLimite.code === '54000') return json({ error: erroLimite.message }, 429);
    if (erroLimite.code === '42501') return json({ error: 'Só o dono da empresa pode convidar.' }, 403);
    console.error('invite-staff: limite', erroLimite.code);
    return json({ error: 'Não deu para enviar o convite agora. Tente de novo em instantes.' }, 500);
  }

  // Convite pendente repetido: não duplica.
  const { data: pendente } = await userClient
    .from('company_invites')
    .select('id')
    .eq('company_id', companyId)
    .eq('email', email)
    .is('accepted_at', null)
    .gt('expires_at', new Date().toISOString())
    .limit(1);
  let conviteCriado = false;
  if (!pendente?.length) {
    const { error } = await userClient.from('company_invites').insert({ company_id: companyId, email, role: 'staff' });
    if (error) {
      // 42501 = a RLS recusou: quem chamou não é dono desta empresa.
      if (error.code === '42501') return json({ error: 'Só o dono da empresa pode convidar.' }, 403);
      // 53400 = limite de usuários do plano: a tela abre o aviso de upgrade.
      if (error.code === '53400') {
        return json({ error: 'Você chegou ao limite de usuários do seu plano. Escolha um plano maior para convidar.', code: '53400', hint: 'users' }, 409);
      }
      console.error('invite-staff: insert', error.code);
      return json({ error: 'Não deu para criar o convite agora. Tente de novo em instantes.' }, 500);
    }
    conviteCriado = true;
  }

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { error: erroEmail } = await admin.auth.admin.inviteUserByEmail(email, redirectTo ? { redirectTo } : undefined);

  if (!erroEmail) return json({ ok: true, invite_created: conviteCriado, email_sent: true, existing_account: false });
  // E-mail já tem conta: o convite fica esperando ao entrar, sem e-mail do Supabase.
  if (erroEmail.code === 'email_exists' || erroEmail.status === 422) {
    return json({ ok: true, invite_created: conviteCriado, email_sent: false, existing_account: true });
  }
  console.error('invite-staff: e-mail', erroEmail.code);
  return json({ ok: true, invite_created: conviteCriado, email_sent: false, existing_account: false, email_error: true });
});
