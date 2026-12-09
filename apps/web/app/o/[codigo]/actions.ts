"use server";

import { headers } from "next/headers";
import { isQuoteCode } from "@evo/core";

/** Aprova ou recusa pelo link. O IP de quem abriu o link vai junto para a auditoria. */
export async function decidirOrcamento(code: string, aprovar: boolean): Promise<{ ok: true; status: string } | { ok: false; error: string }> {
  if (!isQuoteCode(code)) return { ok: false, error: "Orçamento não encontrado." };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return { ok: false, error: "Não deu certo agora. Tente de novo em instantes." };
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || h.get("x-real-ip") || "";
  const res = await fetch(`${url}/rest/v1/rpc/decide_quote`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_code: code, p_approve: aprovar, p_ip: ip || null }),
    cache: "no-store",
  });
  const body = (await res.json().catch(() => null)) as { status?: string; message?: string } | null;
  if (!res.ok) return { ok: false, error: body?.message ?? "Não deu certo agora. Tente de novo em instantes." };
  return { ok: true, status: body?.status ?? "" };
}
