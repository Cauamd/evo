import type { Database } from '@evo/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Cliente Supabase tipado com o banco do Evo (tipos gerados por `pnpm gen:types`). */
export type EvoClient = SupabaseClient<Database>;

export interface ClientConfig {
  url: string;
  /** Chave publishable (anon). A service_role nunca passa por aqui. */
  anonKey: string;
  /** Armazenamento de sessão (SecureStore no app, cookies/localStorage na web). */
  storage?: {
    getItem: (key: string) => string | null | Promise<string | null>;
    setItem: (key: string, value: string) => void | Promise<void>;
    removeItem: (key: string) => void | Promise<void>;
  };
  detectSessionInUrl?: boolean;
}

/** Cria o cliente Supabase. Web e app chamam uma vez e guardam o resultado. */
export function createEvoClient(config: ClientConfig): EvoClient {
  return createClient<Database>(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: config.detectSessionInUrl ?? false,
      ...(config.storage ? { storage: config.storage } : {}),
    },
  });
}
