// Aviso de pagamento do Asaas. Sem JWT (quem chama é o Asaas): vale o token que o Evo registrou na conta da empresa,
// conferido no banco pelo hash. O id do evento não se repete. Sempre responde rápido; erro de token = 401.
import { UUID, adminClient, json } from '../_shared/asaas.ts';

interface Evento {
  id?: string;
  event?: string;
  payment?: { id?: string; value?: number; paymentDate?: string | null; clientPaymentDate?: string | null; confirmedDate?: string | null; billingType?: string };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);
  const company = new URL(req.url).searchParams.get('c') ?? '';
  const token = req.headers.get('asaas-access-token') ?? '';
  if (!UUID.test(company) || !token) return json({ error: 'Não autorizado.' }, 401);
  let ev: Evento;
  try {
    ev = (await req.json()) as Evento;
  } catch {
    return json({ error: 'Pedido inválido.' }, 400);
  }
  const pg = ev.payment;
  if (!ev.id || !ev.event || !pg?.id) return json({ ok: true, result: 'ignored' });
  const dia = (pg.clientPaymentDate ?? pg.paymentDate ?? pg.confirmedDate ?? '').slice(0, 10);
  const { data, error } = await adminClient().rpc('charge_apply_event', {
    p_company: company,
    p_token: token,
    p_event_id: ev.id.slice(0, 120),
    p_event: ev.event,
    p_payment_ref: pg.id,
    p_paid_on: /^\d{4}-\d{2}-\d{2}$/.test(dia) ? dia : null,
    p_billing: pg.billingType ?? null,
    p_value_cents: typeof pg.value === 'number' ? Math.round(pg.value * 100) : null,
  });
  if (error) {
    if (error.code === '42501') return json({ error: 'Não autorizado.' }, 401);
    console.error('asaas-webhook', error.code);
    // 500 faz o Asaas tentar de novo depois.
    return json({ error: 'Falha ao registrar.' }, 500);
  }
  return json({ ok: true, result: data });
});
