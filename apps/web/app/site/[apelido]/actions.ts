"use server";

import { headers } from "next/headers";

/**
 * Mensagem do formulário de contato. O IP vai junto para o limite por pessoa, mas o banco só
 * confia nele quando a chave do servidor (QUOTE_DECIDE_KEY, só no servidor) confere com o Vault.
 */
export async function enviarContato(apelido: string, form: { name: string; phone: string; message: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!/^[a-z0-9-]{3,40}$/.test(apelido)) return { ok: false, error: "Site não encontrado." };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return { ok: false, error: "Não deu certo agora. Tente de novo em instantes." };
  const h = await headers();
  const ip = h.get("x-real-ip")?.trim() || "";
  const res = await fetch(`${url}/rest/v1/rpc/submit_site_lead`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      p_slug: apelido,
      p_name: form.name.slice(0, 80),
      p_phone: form.phone.slice(0, 20),
      p_message: form.message.slice(0, 600),
      p_ip: ip || null,
      p_server_key: process.env.QUOTE_DECIDE_KEY || null,
    }),
    cache: "no-store",
  });
  if (res.ok) return { ok: true };
  const body = (await res.json().catch(() => null)) as { message?: string } | null;
  return { ok: false, error: body?.message ?? "Não deu certo agora. Tente de novo em instantes." };
}
