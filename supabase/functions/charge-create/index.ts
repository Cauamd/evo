// Cria a cobrança na conta Asaas da empresa e grava no Evo. O cartão é digitado na página do Asaas: o Evo nunca vê número de cartão.
import { AsaasError, UUID, adminClient, asaas, cors, dbError, getSecret, json, readBody, userClient } from '../_shared/asaas.ts';

const BILLING = { pix: 'PIX', boleto: 'BOLETO', card: 'CREDIT_CARD' } as const;
type Metodo = keyof typeof BILLING;

interface Preparo {
  environment: 'sandbox' | 'production';
  customer: { name: string; document: string; email: string | null; phone: string | null };
  provider_customer: string | null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);
  const client = userClient(req);
  if (!client) return json({ error: 'Entre na sua conta.' }, 401);
  const b = await readBody(req);
  if (!b) return json({ error: 'Pedido inválido.' }, 400);

  const company = String(b.company_id ?? '');
  const customer = String(b.customer_id ?? '');
  const salePayment = b.sale_payment_id == null ? null : String(b.sale_payment_id);
  const amount = Number(b.amount_cents);
  const method = String(b.method ?? '') as Metodo;
  const dueOn = String(b.due_on ?? '');
  const description = String(b.description ?? '').trim().slice(0, 200);
  if (!UUID.test(company) || !UUID.test(customer) || (salePayment && !UUID.test(salePayment))) return json({ error: 'Pedido inválido.' }, 400);
  if (!Number.isSafeInteger(amount) || !(method in BILLING) || !/^\d{4}-\d{2}-\d{2}$/.test(dueOn) || description.length < 2) {
    return json({ error: 'Confira valor, forma de pagamento, vencimento e descrição.' }, 400);
  }

  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return json({ error: 'Sua sessão venceu. Entre de novo.' }, 401);
  const { data: prep, error: erroPrep } = await client.rpc('charge_prepare', {
    p_company: company, p_customer: customer, p_sale_payment: salePayment, p_amount_cents: amount, p_method: method, p_due_on: dueOn,
  });
  if (erroPrep) return dbError(erroPrep);
  const p = prep as Preparo;

  const segredo = await getSecret(company);
  if (!segredo) return json({ error: 'Ligue a sua conta Asaas em Configurações → Cobrança.' }, 409);
  const { environment: env, api_key: key } = segredo;

  let pagamento: { id: string; invoiceUrl?: string };
  let clienteAsaas = p.provider_customer;
  let pix: string | null = null;
  let linha: string | null = null;
  try {
    if (!clienteAsaas) {
      const c = await asaas<{ id: string }>(env, key, '/customers', {
        method: 'POST',
        body: {
          name: p.customer.name,
          cpfCnpj: p.customer.document,
          ...(p.customer.email ? { email: p.customer.email } : {}),
          ...(p.customer.phone ? { mobilePhone: p.customer.phone } : {}),
          externalReference: customer,
          // Quem avisa o cliente é a empresa (lembretes com wa.me); o Asaas não manda e-mail nem SMS sozinho.
          notificationDisabled: true,
        },
      });
      clienteAsaas = c.id;
    }
    pagamento = await asaas<{ id: string; invoiceUrl?: string }>(env, key, '/payments', {
      method: 'POST',
      body: { customer: clienteAsaas, billingType: BILLING[method], value: amount / 100, dueDate: dueOn, description, externalReference: salePayment ?? undefined },
    });
    if (method === 'pix') pix = (await asaas<{ payload?: string }>(env, key, `/payments/${pagamento.id}/pixQrCode`)).payload ?? null;
    if (method === 'boleto') linha = (await asaas<{ identificationField?: string }>(env, key, `/payments/${pagamento.id}/identificationField`)).identificationField ?? null;
  } catch (e) {
    if (e instanceof AsaasError) return json({ error: e.message }, e.status === 401 ? 409 : 400);
    return json({ error: 'Não deu para falar com o Asaas agora. Tente de novo em instantes.' }, 502);
  }

  const { data: gravada, error } = await adminClient().rpc('charge_record', {
    p_company: company,
    p_user: auth.user.id,
    p: {
      customer_id: customer, sale_payment_id: salePayment, amount_cents: amount, method, due_on: dueOn, description,
      provider_ref: pagamento.id, provider_customer: clienteAsaas, pix_code: pix, boleto_line: linha, link: pagamento.invoiceUrl ?? null,
    },
  });
  if (error) {
    // Não gravou aqui: desfaz no Asaas para não ficar cobrança solta.
    try {
      await asaas(env, key, `/payments/${pagamento.id}`, { method: 'DELETE' });
    } catch {
      console.error('charge-create: não deu para desfazer no Asaas');
    }
    return dbError(error);
  }
  return json(gravada);
});
