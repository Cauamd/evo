import 'react-native-url-polyfill/auto';

import { createEvoClient } from '@evo/data';
import { AppState } from 'react-native';

import { secureStorage } from './secure-storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error('Configure EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY (veja .env.example).');
}

/** Cliente único do app. Só a chave publishable; a service_role nunca passa por aqui. */
export const supabase = createEvoClient({ url, anonKey, storage: secureStorage });

// No celular o relógio de renovação para em segundo plano: liga e desliga junto com o app
// (recomendação do Supabase para React Native), para o token não chegar vencido na volta.
AppState.addEventListener('change', (estado) => {
  if (estado === 'active') void supabase.auth.startAutoRefresh();
  else void supabase.auth.stopAutoRefresh();
});
