import '../../global.css';

import { AuthProvider, useAuth } from '@evo/data';
import { colors } from '@evo/ui-tokens';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';

import { supabase } from '@/lib/supabase';
import { Carregando } from '@/ui/primitives';

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } }));
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider client={supabase}>
        <StatusBar style="light" />
        <Navegacao />
      </AuthProvider>
    </QueryClientProvider>
  );
}

function Navegacao() {
  const { ready, session } = useAuth();
  if (!ready) return <Carregando />;
  const logado = !!session;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.base } }}>
      {/* Só para quem ainda não entrou. */}
      <Stack.Protected guard={!logado}>
        <Stack.Screen name="entrar" />
        <Stack.Screen name="cadastro" />
        <Stack.Screen name="recuperar" />
      </Stack.Protected>

      {/* O link do e-mail de recuperação abre aqui já com uma sessão de recuperação. */}
      <Stack.Screen name="nova-senha" />

      <Stack.Protected guard={logado}>
        <Stack.Screen name="index" />
      </Stack.Protected>
    </Stack>
  );
}
