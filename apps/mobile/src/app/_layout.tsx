import '../../global.css';

import { AuthProvider, CompanyProvider, useAuth, useCompany } from '@evo/data';
import { colors } from '@evo/ui-tokens';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';

import { activeCompanyStorage } from '@/lib/active-company-storage';
import { FilaVendasProvider } from '@/lib/fila-vendas';
import { supabase } from '@/lib/supabase';
import { Carregando } from '@/ui/primitives';

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } }));
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider client={supabase}>
        <CompanyProvider client={supabase} storage={activeCompanyStorage}>
          <FilaVendasProvider>
            <StatusBar style="light" />
            <Navegacao />
          </FilaVendasProvider>
        </CompanyProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

function Navegacao() {
  const { ready, session } = useAuth();
  const { loading, companies } = useCompany();
  if (!ready || (session && loading)) return <Carregando />;
  const logado = !!session;
  const temEmpresa = logado && companies.length > 0;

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

      {/* Logado: criar empresa ou aceitar convite (sem empresa, é a única tela). */}
      <Stack.Protected guard={logado}>
        <Stack.Screen name="empresa" />
      </Stack.Protected>

      <Stack.Protected guard={temEmpresa}>
        <Stack.Screen name="index" />
        <Stack.Screen name="equipe" />
        <Stack.Screen name="modulos" />
        <Stack.Screen name="comecar" />
        <Stack.Screen name="modulo/[key]" />
        <Stack.Screen name="produtos/index" />
        <Stack.Screen name="produtos/form" />
        <Stack.Screen name="estoque/index" />
        <Stack.Screen name="estoque/[id]" />
        <Stack.Screen name="clientes/index" />
        <Stack.Screen name="clientes/form" />
        <Stack.Screen name="clientes/[id]" />
        <Stack.Screen name="vendas/index" />
        <Stack.Screen name="vendas/nova" />
        <Stack.Screen name="vendas/[id]" />
        <Stack.Screen name="resumo" />
        <Stack.Screen name="avisos" />
        <Stack.Screen name="receber/index" />
        <Stack.Screen name="receber/[id]" />
        <Stack.Screen name="compras/index" />
        <Stack.Screen name="compras/nova" />
        <Stack.Screen name="compras/[id]" />
      </Stack.Protected>
    </Stack>
  );
}
