import { createClient, type SupabaseClient } from '@supabase/supabase-js';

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
export function createEvoClient(config: ClientConfig): SupabaseClient {
  return createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: config.detectSessionInUrl ?? false,
      ...(config.storage ? { storage: config.storage } : {}),
    },
  });
}
