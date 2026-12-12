"use server";

import { headers } from "next/headers";
import { isQuoteCode } from "@evo/core";

/**
 * Aprova ou recusa pelo link. O IP de quem abriu o link vai junto para a auditoria, mas o banco só
 * confia nele quando a chave do servidor (QUOTE_DECIDE_KEY, só no servidor) confere com o Vault.
 */
export async function decidirOrcamento(code: string, aprovar: boolean): Promise<{ ok: true; status: string } | { ok: false; error: string }> {
  if (!isQuoteCode(code)) return { ok: false, error: "Orçamento não encontrado." };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return { ok: false, error: "Não deu certo agora. Tente de novo em instantes." };
  const h = await headers();
  // x-real-ip é posto pela Vercel; x-forwarded-for pode vir com o que o cliente mandou.
  const ip = h.get("x-real-ip")?.trim() || "";
  const serverKey = process.env.QUOTE_DECIDE_KEY || null;
  const res = await fetch(`${url}/rest/v1/rpc/decide_quote`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_code: code, p_approve: aprovar, p_ip: ip || null, p_server_key: serverKey }),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => null)) as { status?: string; message?: string } | null;
  if (!res.ok) return { ok: false, error: body?.message ?? "Não deu certo agora. Tente de novo em instantes." };
  return { ok: true, status: body?.status ?? "" };
}
