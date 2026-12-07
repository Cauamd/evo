import 'react-native-url-polyfill/auto';

import { createEvoClient } from '@evo/data';

import { secureStorage } from './secure-storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error('Configure EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY (veja .env.example).');
}

/** Cliente único do app. Só a chave publishable; a service_role nunca passa por aqui. */
export const supabase = createEvoClient({ url, anonKey, storage: secureStorage });
