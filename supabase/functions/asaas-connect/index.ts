// Liga (ou desliga) a conta Asaas da empresa. Só o dono.
// 1. Confere no banco, com o JWT da pessoa, que é o dono e que o plano libera cobrança.
// 2. Valida a chave no Asaas e registra o webhook na conta dele, com um token próprio.
// 3. Guarda a chave no Vault (service_role). A resposta traz só os 4 últimos caracteres.
import { AsaasError, UUID, adminClient, asaas, cors, dbError, getSecret, json, readBody, userClient, type AsaasEnv } from '../_shared/asaas.ts';

const EVENTOS = ['PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED', 'PAYMENT_DELETED', 'PAYMENT_REFUNDED'];

function token() {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);
  const client = userClient(req);
  if (!client) return json({ error: 'Entre na sua conta.' }, 401);
  const body = await readBody(req);
  if (!body) return json({ error: 'Pedido inválido.' }, 400);
  const company = typeof body.company_id === 'string' ? body.company_id : '';
  if (!UUID.test(company)) return json({ error: 'Empresa inválida.' }, 400);

  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return json({ error: 'Sua sessão venceu. Entre de novo.' }, 401);
  const { data: check, error: erroCheck } = await client.rpc('gateway_connect_check', { p_company: company });
  if (erroCheck) return dbError(erroCheck);
  const antigo = (check as { webhook_ref?: string | null } | null)?.webhook_ref ?? null;
  const admin = adminClient();

  // Desligar: tira o webhook da conta do Asaas (se der) e apaga a chave.
  if (body.action === 'disconnect') {
    try {
      const s = await getSecret(company);
      if (s?.webhook_ref) await asaas(s.environment, s.api_key, `/webhooks/${s.webhook_ref}`, { method: 'DELETE' });
    } catch (e) {
      console.error('asaas-connect: remover webhook', e instanceof AsaasError ? e.status : 'erro');
    }
    const { error } = await admin.rpc('gateway_remove', { p_company: company, p_user: auth.user.id });
    if (error) return dbError(error);
    return json({ ok: true });
  }

  const env: AsaasEnv = body.environment === 'production' ? 'production' : 'sandbox';
  const key = typeof body.api_key === 'string' ? body.api_key.trim() : '';
  if (key.length < 20 || key.length > 300 || /\s/.test(key)) return json({ error: 'Cole a chave da API inteira, como aparece no Asaas.' }, 400);

  try {
    await asaas(env, key, '/finance/balance');
  } catch (e) {
    if (e instanceof AsaasError) return json({ error: e.message }, 400);
    return json({ error: 'Não deu para falar com o Asaas agora. Tente de novo em instantes.' }, 502);
  }

  // Webhook novo com token novo; o antigo, se existir, sai (a chave pode ser de outra conta: tentamos e seguimos).
  if (antigo) {
    try {
      await asaas(env, key, `/webhooks/${antigo}`, { method: 'DELETE' });
    } catch {
      // segue
    }
  }
  const t = token();
  let webhookRef: string;
  try {
    const wh = await asaas<{ id: string }>(env, key, '/webhooks', {
      method: 'POST',
      body: {
        name: 'Evo ERP',
        url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/asaas-webhook?c=${company}`,
        email: auth.user.email,
        enabled: true,
        interrupted: false,
        apiVersion: 3,
        authToken: t,
        sendType: 'SEQUENTIALLY',
        events: EVENTOS,
      },
    });
    webhookRef = wh.id;
  } catch (e) {
    if (e instanceof AsaasError) return json({ error: `A chave vale, mas o Asaas não aceitou o aviso de pagamento: ${e.message}` }, 400);
    return json({ error: 'Não deu para falar com o Asaas agora. Tente de novo em instantes.' }, 502);
  }

  const { error } = await admin.rpc('gateway_save', {
    p_company: company, p_user: auth.user.id, p_environment: env, p_key: key, p_token: t, p_webhook_ref: webhookRef,
  });
  if (error) return dbError(error);
  return json({ ok: true, key_hint: key.slice(-4), environment: env });
});
