import { activeModules, formatBRL, periodRange } from '@evo/core';
import { useAuth, useCompany, useCompanyProfile, useModules, useNotifications, useSalesSummary, useWritable } from '@evo/data';
import { Link, useRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFilaVendas } from '@/lib/fila-vendas';
import { useBiometria } from '@/lib/biometria';
import { rota } from '@/lib/ir';
import { FaixaAssinatura } from '@/ui/assinatura';
import { Aviso, Botao, LinkTexto, Pilula, Secao } from '@/ui/primitives';

/** Telas prontas no app; os outros módulos abrem "em breve". customer_history vive dentro de Clientes. */
const ROTAS: Partial<Record<string, string>> = {
  products: '/produtos',
  stock: '/estoque',
  customers: '/clientes',
  sales: '/vendas',
  purchases: '/compras',
  reports: '/resumo',
  cash: '/caixa',
  quotes: '/orcamentos',
};

export default function Inicio() {
  const { user, signOut } = useAuth();
  const { companies, active, setActive } = useCompany();
  const router = useRouter();
  const { modules, loading, error, refetch } = useModules();
  const menu = activeModules(modules).filter((m) => m.key !== 'customer_history' && m.key !== 'dashboard');
  const { pendentes } = useFilaVendas();
  const perfil = useCompanyProfile();
  const falta = active?.role === 'owner' && !!perfil.data && !perfil.data.settings.onboardedAt;
  const escreve = useWritable();
  const temVendas = menu.some((m) => m.key === 'sales');
  const vende = temVendas && escreve;
  const avisos = useNotifications();
  const novosAvisos = (avisos.data ?? []).filter((n) => !n.read).length;
  const comResumo = modules.includes('reports');
  const hoje = periodRange('today');
  const mes = periodRange('month');
  const resumoHoje = useSalesSummary(hoje.from, hoje.to, 'day', comResumo);
  const resumoMes = useSalesSummary(mes.from, mes.to, 'day', comResumo);
  const bio = useBiometria();
  const nome = typeof user?.user_metadata?.name === 'string' ? user.user_metadata.name : (user?.email ?? '');

  return (
    <SafeAreaView edges={['top', 'left', 'right']} className="flex-1 bg-base">
      <ScrollView contentContainerClassName="gap-6 px-6 py-8">
        <View className="gap-1">
          <Text accessibilityRole="header" className="text-[28px] font-bold text-lav-clara">
            Olá, {nome.split(' ')[0]}
          </Text>
          <Text className="text-[16px] text-lav-suave">
            Empresa: <Text className="font-semibold text-lav-clara">{active?.name}</Text>
            {active?.role === 'owner' ? ' · você é o dono' : ' · funcionário'}
          </Text>
        </View>

        <FaixaAssinatura />

        {falta ? (
          <Secao titulo="Começar">
            <Text className="text-[15px] leading-6 text-lav-suave">Faltam poucos passos: dados da empresa, módulos e primeiros produtos.</Text>
            <Botao titulo="Configurar minha empresa" onPress={() => router.push('/comecar')} />
          </Secao>
        ) : null}

        {comResumo && resumoHoje.data && resumoMes.data ? (
          <Secao titulo="Resumo">
            <View className="flex-row gap-3">
              <View className="flex-1 gap-1">
                <Text className="text-[13px] text-lav-suave">Hoje</Text>
                <Text className="text-[20px] font-bold text-lav-clara">{formatBRL(resumoHoje.data.totalCents)}</Text>
                <Text className="text-[13px] text-lav-suave">{resumoHoje.data.count} {resumoHoje.data.count === 1 ? 'venda' : 'vendas'}</Text>
              </View>
              <View className="flex-1 gap-1">
                <Text className="text-[13px] text-lav-suave">No mês</Text>
                <Text className="text-[20px] font-bold text-lav-clara">{formatBRL(resumoMes.data.totalCents)}</Text>
                <Text className="text-[13px] text-lav-suave">{resumoMes.data.count} {resumoMes.data.count === 1 ? 'venda' : 'vendas'}</Text>
              </View>
            </View>
          </Secao>
        ) : null}

        {novosAvisos ? <Botao titulo={`${novosAvisos} ${novosAvisos === 1 ? 'aviso novo' : 'avisos novos'}`} variante="secundario" onPress={() => router.push('/avisos')} /> : null}
        {vende ? <Botao titulo="Nova venda" onPress={() => router.push('/vendas/nova')} /> : null}
        {pendentes.length ? (
          <Aviso tom="erro" texto={`${pendentes.length} ${pendentes.length === 1 ? 'venda esperando' : 'vendas esperando'} internet. Sobem sozinhas; veja em Vendas.`} />
        ) : null}

        <Secao titulo="Menu">
          {loading ? <Text className="text-[15px] text-lav-suave">Carregando módulos…</Text> : null}
          {error ? (
            <>
              <Aviso tom="erro" texto="Não deu para carregar os módulos agora." />
              <LinkTexto texto="Tentar de novo" onPress={refetch} />
            </>
          ) : null}
          {!loading && !error && menu.length === 0 ? (
            <Text className="text-[15px] text-lav-suave">
              Nenhum módulo ligado. {active?.role === 'owner' ? 'Ligue em Módulos.' : 'Peça ao dono da empresa.'}
            </Text>
          ) : null}
          {menu.map((m) => (
            <Botao key={m.key} titulo={m.label} variante="secundario" onPress={() => router.push(rota(ROTAS[m.key] ?? `/modulo/${m.key}`))} />
          ))}
          {temVendas ? <Botao titulo="A receber" variante="secundario" onPress={() => router.push('/receber')} /> : null}
        </Secao>

        <Secao titulo="Suas empresas">
          <View className="flex-row flex-wrap gap-2">
            {companies.map((c) => (
              <Pilula key={c.id} texto={c.name} ativo={c.id === active?.id} onPress={() => setActive(c.id)} />
            ))}
          </View>
          <Link href="/empresa" asChild>
            <LinkTexto texto="Nova empresa ou convites" onPress={() => {}} />
          </Link>
        </Secao>

        {active?.role === 'owner' ? (
          <>
            <Link href="/modulos" asChild>
              <Botao titulo="Módulos" variante="secundario" onPress={() => {}} />
            </Link>
            <Botao titulo="Contas a pagar" variante="secundario" onPress={() => router.push(rota('/pagar'))} />
            <Botao titulo="Planos" variante="secundario" onPress={() => router.push(rota('/planos'))} />
            <Link href="/equipe" asChild>
              <Botao titulo="Equipe e convites" variante="secundario" onPress={() => {}} />
            </Link>
          </>
        ) : null}

        {bio.disponivel ? <Botao titulo={bio.ativada ? 'Desligar bloqueio por digital' : 'Ligar bloqueio por digital'} variante="secundario" onPress={() => void bio.definir(!bio.ativada)} /> : null}
        {__DEV__ ? <Botao titulo="Galeria do novo visual (dev)" variante="secundario" onPress={() => router.push(rota('/dev/kit'))} /> : null}
        <Botao titulo="Sair" variante="secundario" onPress={() => void signOut()} />
      </ScrollView>
    </SafeAreaView>
  );
}
