import '../../global.css';

import { AuthProvider, CompanyProvider, limitKindOf, moduleLockedOf, useAuth, useCompany, useSubscription } from '@evo/data';
import { LIMIT_LABEL, isSessionError, moduleInfo } from '@evo/core';
import { colors } from '@evo/ui-tokens';
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { activeCompanyStorage } from '@/lib/active-company-storage';
import { BiometriaProvider } from '@/lib/biometria';
import { FilaVendasProvider } from '@/lib/fila-vendas';
import { rota } from '@/lib/ir';
import { supabase } from '@/lib/supabase';
import { fontesEvo } from '@/ui/evo/fontes';
import { CascaFolhas, CascaProvider } from '@/ui/casca/CascaContext';
import { Carregando, PortalProvider, RecadoHost } from '@/ui/evo';
import { MarcaProvider } from '@/ui/marca/Marca';

// A splash fica na tela até as fontes carregarem, para o texto não trocar de fonte na cara do usuário.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** O app voltou para a frente: o AuthProvider confere se a sessão ainda vale. */
function aoVoltar(cb: () => void) {
  const sub = AppState.addEventListener('change', (s) => s === 'active' && cb());
  return () => sub.remove();
}

export default function RootLayout() {
  const [fontesProntas, erroFontes] = useFonts(fontesEvo);
  // Se as fontes falharem, o app abre com a fonte do sistema em vez de ficar preso na splash.
  const fontesResolvidas = fontesProntas || !!erroFontes;
  useEffect(() => {
    if (fontesResolvidas) void SplashScreen.hideAsync().catch(() => undefined);
  }, [fontesResolvidas]);

  const [queryClient] = useState(
    () =>
      new QueryClient({
        // Limite do plano (SQLSTATE 53400): explica e leva para os planos, como o LimitModal do web.
        mutationCache: new MutationCache({
          onError: (e) => {
            const tipo = limitKindOf(e);
            const modulo = tipo ? null : moduleLockedOf(e);
            if (!tipo && !modulo) return;
            const titulo = tipo ? 'Limite do seu plano' : 'Recurso fora do seu plano';
            const texto = tipo
              ? `Você chegou ao limite de ${LIMIT_LABEL[tipo].many}. Escolha um plano para continuar.`
              : `${moduleInfo(modulo ?? '')?.label ?? 'Este recurso'} só faz alterações em planos maiores. Você continua podendo consultar. Escolha um plano para continuar.`;
            Alert.alert(titulo, texto, [
              { text: 'Agora não', style: 'cancel' },
              { text: 'Ver planos', onPress: () => router.push(rota('/planos')) },
            ]);
          },
        }),
        // Sessão recusada não tenta de novo: o AuthProvider confere e leva ao login.
        defaultOptions: { queries: { retry: (n, e) => n < 1 && !isSessionError(e), staleTime: 30_000 } },
      }),
  );
  if (!fontesResolvidas) return null;
  return (
    // Uma única raiz de gestos, em volta de tudo (navegação e folhas do portal).
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider client={supabase} subscribeForeground={aoVoltar}>
          <CompanyProvider client={supabase} storage={activeCompanyStorage}>
            <MarcaProvider>
              <FilaVendasProvider>
                <StatusBar style="light" />
                <KeyboardProvider>
                  <CascaProvider>
                    <PortalProvider>
                      <BiometriaProvider>
                        <Navegacao />
                      </BiometriaProvider>
                      <CascaFolhas />
                    </PortalProvider>
                  </CascaProvider>
                  <RecadoHost />
                </KeyboardProvider>
              </FilaVendasProvider>
            </MarcaProvider>
          </CompanyProvider>
        </AuthProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

function Navegacao() {
  const { ready, session } = useAuth();
  const { loading, companies } = useCompany();
  // Espera o plano na primeira abertura: sem ele, a tela travada piscava como liberada e o banco recusava a consulta.
  const { isLoading: semPlano } = useSubscription();
  const [abriu, setAbriu] = useState(false);
  if (!ready || (session && (loading || (semPlano && !abriu)))) return <Carregando />;
  if (session && !abriu) setAbriu(true);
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
        {/* Toda tela do app fica aqui dentro. Tela fora desta lista não tem guarda e abre sem login. */}
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="equipe" />
        <Stack.Screen name="modulos" />
        <Stack.Screen name="comecar" />
        <Stack.Screen name="modulo/[key]" />
        <Stack.Screen name="produtos/index" />
        <Stack.Screen name="produtos/form" />
        <Stack.Screen name="estoque/index" />
        <Stack.Screen name="estoque/[id]" />
        <Stack.Screen name="clientes/form" />
        <Stack.Screen name="clientes/[id]" />
        <Stack.Screen name="vendas/nova" />
        <Stack.Screen name="vendas/[id]" />
        <Stack.Screen name="resumo" />
        <Stack.Screen name="relatorio-vendas" />
        <Stack.Screen name="meu-painel" />
        <Stack.Screen name="unidades" />
        <Stack.Screen name="relatorio-compras" />
        <Stack.Screen name="funil" />
        <Stack.Screen name="avisos" />
        <Stack.Screen name="busca" />
        <Stack.Screen name="receber/index" />
        <Stack.Screen name="receber/[id]" />
        <Stack.Screen name="fornecedores" />
        <Stack.Screen name="compras/index" />
        <Stack.Screen name="compras/nova" />
        <Stack.Screen name="compras/[id]" />
        <Stack.Screen name="caixa" />
        <Stack.Screen name="orcamentos/index" />
        <Stack.Screen name="orcamentos/form" />
        <Stack.Screen name="auditoria" />
        <Stack.Screen name="bem-vindo" />
        <Stack.Screen name="cobrancas/index" />
        <Stack.Screen name="cobrancas/[id]" />
        <Stack.Screen name="cobrancas/nova" />
        <Stack.Screen name="cobrancas/conta" />
        <Stack.Screen name="cobrancas/lembretes" />
        <Stack.Screen name="conciliacao" />
        <Stack.Screen name="configuracoes" />
        <Stack.Screen name="financeiro" />
        <Stack.Screen name="historico" />
        <Stack.Screen name="implantacao" />
        <Stack.Screen name="importar" />
        <Stack.Screen name="marca" />
        <Stack.Screen name="site/index" />
        <Stack.Screen name="site/pagina" />
        <Stack.Screen name="suporte/index" />
        <Stack.Screen name="suporte/[id]" />
        <Stack.Screen name="suporte/novo" />
        <Stack.Screen name="dev/kit" />
        <Stack.Screen name="dev/pagina" />
        <Stack.Screen name="pagar" />
        <Stack.Screen name="planos" />
        <Stack.Screen name="estoque/contagem" />
      </Stack.Protected>
    </Stack>
  );
}
