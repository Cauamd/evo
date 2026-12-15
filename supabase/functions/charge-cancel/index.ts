// Cancela a cobrança no Asaas e marca no Evo.
import { AsaasError, UUID, adminClient, asaas, cors, dbError, getSecret, json, readBody, userClient } from '../_shared/asaas.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);
  const client = userClient(req);
  if (!client) return json({ error: 'Entre na sua conta.' }, 401);
  const b = await readBody(req);
  const charge = String(b?.charge_id ?? '');
  if (!UUID.test(charge)) return json({ error: 'Cobrança inválida.' }, 400);

  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return json({ error: 'Sua sessão venceu. Entre de novo.' }, 401);
  const { data, error: erroCheck } = await client.rpc('charge_cancel_check', { p_charge: charge });
  if (erroCheck) return dbError(erroCheck);
  const c = data as { company_id: string; provider_ref: string; environment: string };

  const segredo = await getSecret(c.company_id);
  if (!segredo) return json({ error: 'Ligue a sua conta Asaas em Configurações → Cobrança.' }, 409);
  if (segredo.environment !== c.environment) return json({ error: 'Essa cobrança é de outro ambiente do Asaas. Cancele direto no Asaas.' }, 409);
  try {
    await asaas(segredo.environment, segredo.api_key, `/payments/${c.provider_ref}`, { method: 'DELETE' });
  } catch (e) {
    // Já apagada no Asaas: segue e marca aqui.
    if (!(e instanceof AsaasError && e.status === 404)) {
      if (e instanceof AsaasError) return json({ error: e.message }, 400);
      return json({ error: 'Não deu para falar com o Asaas agora. Tente de novo em instantes.' }, 502);
    }
  }
  const { error } = await adminClient().rpc('charge_mark_canceled', { p_charge: charge, p_user: auth.user.id });
  if (error) return dbError(error);
  return json({ ok: true });
});
