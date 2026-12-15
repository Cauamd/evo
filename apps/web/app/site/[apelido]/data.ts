import { cache } from "react";
import type { PublicSite } from "@evo/core";

/** Busca o site publicado (sem login). Null se não existe, não está no ar ou o plano não deixa. */
export const buscarSite = cache(async (apelido: string): Promise<PublicSite | null> => {
  if (!/^[a-z0-9-]{3,40}$/.test(apelido)) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const res = await fetch(`${url}/rest/v1/rpc/public_site`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_slug: apelido }),
    next: { revalidate: 60 },
  });
  if (!res.ok) return null;
  return (await res.json()) as PublicSite | null;
});
