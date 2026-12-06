import { createEvoClient } from "@evo/data";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error("Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY (veja .env.example).");
}

/** Cliente único do navegador. Só usa a chave publishable; a service_role nunca passa por aqui. */
export const supabase = createEvoClient({ url, anonKey, detectSessionInUrl: true });
