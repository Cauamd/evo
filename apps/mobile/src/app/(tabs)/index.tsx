import { deltaPercent, formatBRL, saudacao, vocabLabel } from '@evo/core';
import { useAuth, useBusinessProfile, useCompany, useCompanyProfile, useCustomers, useDashboardMetrics, useFeature, useModules, useNotifications, usePermissions, useProducts, useSales, useSalesSummary, useVocab } from '@evo/data';
import { useRouter } from 'expo-router';
import { Bell, CalendarDays, Check, CircleAlert, Circle, Fingerprint, PackageOpen, TrendingUp, Users, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { useBiometria } from '@/lib/biometria';
import { useFilaVendas } from '@/lib/fila-vendas';
import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { FaixaPlano } from '@/ui/casca/FaixaPlano';
import { nomeDoUsuario } from '@/ui/casca/ContaSheet';
import { AtalhosDoPerfil } from '@/ui/inicio/AtalhosDoPerfil';
import { MeuPainel } from '@/ui/inicio/MeuPainel';
import { SeletorUnidade } from '@/ui/inicio/SeletorUnidade';
import { BarrasH, BarrasMensais, Botao, Card, Icone, Indicador, Roda, Sheet, Skeleton, Texto, Vazio } from '@/ui/evo';

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

/** Início: indicadores do mês, gráfico, mais vendidos, avisos e primeiros passos. */
export default function Inicio() {
  const router = useRouter();
  const { user } = useAuth();
  const { active } = useCompany();
  const { has, loading: carregandoModulos } = useModules();
  // P2: só o dono com o recurso abre Contas a pagar; os outros veem as compras em aberto.
  const { isOwner, canScreen } = usePermissions();
  const comContas = useFeature('contas-pagar') && isOwner;
  const agora = new Date();
  const [ano, setAno] = useState(agora.getFullYear());
  const [mes, setMes] = useState(agora.getMonth() + 1);
  const [escolhendo, setEscolhendo] = useState(false);
  // Funcionário sem a tela Dashboard no perfil (ADR 0030) não carrega os números.
  const comPainel = has('dashboard') && canScreen('dashboard');
  const metricas = useDashboardMetrics(ano, mes, comPainel);
  // D21: o que entrou de fato no mês (à vista + fiado recebido), o mesmo número do Resumo.
  const mm = String(mes).padStart(2, '0');
  const fimDoMes = String(new Date(ano, mes, 0).getDate()).padStart(2, '0');
  const doMes = useSalesSummary(`${ano}-${mm}-01`, `${ano}-${mm}-${fimDoMes}`, 'day', comPainel && has('reports'));
  const entrou = doMes.data?.receivedCents ?? null;
  const avisos = useNotifications();
  const { pendentes } = useFilaVendas();
  const bio = useBiometria();
  const perfil = useCompanyProfile();
  const negocio = useBusinessProfile();
  const vocab = useVocab();
  const produtos = useProducts();
  const clientes = useCustomers();
  // Sem depender do Painel (D2): basta existir uma venda.
  const umaVenda = useSales({ limit: 1 });
  const { width } = useWindowDimensions();
  const largura = Math.round((width - 32) * 0.85);
  const dono = active?.role === 'owner';

  const primeiroNome = (nomeDoUsuario(user).split(' ')[0] ?? '').split('@')[0] ?? '';
  const novos = (avisos.data ?? []).filter((n) => !n.read);
  const m = metricas.data;
  const variacao = m ? deltaPercent(m.monthTotalCents, m.prevTotalCents) : null;

  const passos = [
    { rotulo: 'Cadastrar o primeiro produto', feito: (produtos.data?.length ?? 0) > 0, rota: '/produtos/form', visivel: has('products') },
    { rotulo: 'Cadastrar o primeiro cliente', feito: (clientes.data?.length ?? 0) > 0, rota: '/clientes/form', visivel: has('customers') },
    { rotulo: 'Fazer a primeira venda', feito: (umaVenda.data?.length ?? 0) > 0, rota: '/vendas/nova', visivel: has('sales') },
  ].filter((p) => p.visivel);
  const faltam = passos.filter((p) => !p.feito);
  const faltaOnboarding = dono && !!perfil.data && !perfil.data.settings.onboardedAt;
  const faltaPerfil = dono && !!negocio.data && !negocio.data.done && !faltaOnboarding;

  return (
    <Page
      emAbas
      titulo={`${saudacao(agora)}${primeiroNome ? `, ${primeiroNome}` : ''}`}
      hero={
        comPainel ? (
          <View className="flex-row items-center justify-between gap-3">
            <Texto v="legenda" cor="lavSuave" numberOfLines={1} style={{ flex: 1 }}>
              {active?.name}
            </Texto>
            <Botao titulo={`${MESES[mes - 1]} de ${ano}`} variante="escuro" icone={CalendarDays} onPress={() => setEscolhendo(true)} />
          </View>
        ) : (
          <Texto v="legenda" cor="lavSuave">
            {active?.name}
          </Texto>
        )
      }>
      <View className="gap-6">
        <FaixaPlano />
        <SeletorUnidade />

        {pendentes.length ? (
          <View accessibilityRole="alert" className="rounded-dd border border-erro-ink/40 bg-erro/10 px-4 py-3">
            <Texto v="legenda" cor="erroInk">
              {pendentes.length} {pendentes.length === 1 ? 'venda esperando' : 'vendas esperando'} internet. Elas sobem sozinhas; veja em Vendas.
            </Texto>
          </View>
        ) : null}

        {/* F4 T3: o funcionário vê o painel dele (vendas, meta, comissão e tarefas). */}
        {!dono && active ? <MeuPainel largura={largura} /> : null}

        {faltaOnboarding ? (
          <Card className="gap-3">
            <Texto v="h4">Vamos configurar sua empresa</Texto>
            <Texto v="legenda" cor="inkSoft">
              Faltam poucos passos: dados da empresa, módulos e primeiros produtos.
            </Texto>
            <Botao titulo="Configurar minha empresa" onPress={() => router.push(rota('/comecar'))} />
          </Card>
        ) : null}

        {faltaPerfil ? (
          <Card className="gap-3">
            <Texto v="h4">Conte sobre o seu negócio</Texto>
            <Texto v="legenda" cor="inkSoft">
              São poucas perguntas. Assim o Evo usa as palavras do seu dia a dia e destaca o que mais importa.
            </Texto>
            <Botao titulo="Responder" variante="secundario" onPress={() => router.push(rota('/bem-vindo'))} />
          </Card>
        ) : null}

        {carregandoModulos ? (
          <Skeleton className="h-[148px] rounded-kpi" />
        ) : !comPainel ? (
          // Funcionário sem a tela Dashboard: o painel dele (acima) já basta.
          !dono && has('dashboard') ? null : (
          <Vazio
            icone={TrendingUp}
            titulo={has('dashboard') ? 'O painel não está no seu acesso' : 'O painel está desligado'}
            texto={dono ? 'Ligue o módulo Dashboard para ver faturamento, gráficos e mais vendidos.' : has('dashboard') ? 'Peça ao dono para liberar o Dashboard no seu perfil.' : 'Peça ao dono da empresa para ligar o módulo Dashboard.'}
            acao={dono ? <Botao titulo="Ver módulos" variante="secundario" onPress={() => router.push(rota('/modulos'))} /> : undefined}
          />
          )
        ) : metricas.isError ? (
          <Card className="items-center gap-3 py-8">
            <Icone icone={CircleAlert} tamanho={28} cor="erroInk" />
            <Texto v="legenda" cor="inkSoft" className="text-center">
              Não deu para carregar os números agora.
            </Texto>
            <Botao titulo="Tentar de novo" variante="secundario" onPress={() => void metricas.refetch()} />
          </Card>
        ) : !m ? (
          <Skeleton className="h-[148px] rounded-kpi" />
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={largura + 12}
              decelerationRate="fast"
              className="-mx-4"
              contentContainerClassName="gap-3 px-4"
              accessibilityLabel="Indicadores">
              <Indicador escuro largura={largura} rotulo={`Vendido em ${MESES[mes - 1]!.toLowerCase()}`} valor={formatBRL(m.monthTotalCents)} icone={Wallet}>
                <View className="flex-row flex-wrap items-center gap-x-3">
                  {variacao !== null ? (
                    <Texto v="legenda" cor={variacao >= 0 ? 'sucesso' : 'erro'}>
                      {variacao >= 0 ? '↑' : '↓'} {Math.abs(Math.round(variacao))}% sobre o mês anterior
                    </Texto>
                  ) : (
                    <Texto v="legenda" cor="lavSuave">
                      {m.monthCount} {m.monthCount === 1 ? 'venda' : 'vendas'}
                    </Texto>
                  )}
                  {m.monthProfitCents !== null ? (
                    <Texto v="legenda" cor={m.monthProfitCents >= 0 ? 'sucesso' : 'erro'}>
                      Lucro {formatBRL(m.monthProfitCents)}
                    </Texto>
                  ) : null}
                  {entrou !== null ? (
                    <Texto v="legenda" cor="lavSuave">
                      Entrou {formatBRL(entrou)}
                    </Texto>
                  ) : null}
                </View>
              </Indicador>
              <Indicador largura={largura} rotulo={`Vendido em ${ano}`} valor={formatBRL(m.yearTotalCents)} icone={Wallet}>
                {m.yearProfitCents !== null ? (
                  <Texto v="legenda" cor={m.yearProfitCents >= 0 ? 'sucessoInk' : 'erroInk'}>
                    Lucro {formatBRL(m.yearProfitCents)}
                  </Texto>
                ) : null}
              </Indicador>
              <Indicador largura={largura} rotulo="A receber (fiado)" valor={formatBRL(m.receivableCents)} icone={Wallet}>
                <Pressable accessibilityRole="link" onPress={() => router.push(rota('/receber'))}>
                  <Texto v="legenda" cor="indigo" peso={500}>
                    Ver quem deve
                  </Texto>
                </Pressable>
              </Indicador>
              {m.payableCents !== null ? (
                <Indicador largura={largura} rotulo="A pagar" valor={formatBRL(m.payableCents)} icone={Wallet}>
                  <Pressable accessibilityRole="link" onPress={() => router.push(rota(comContas ? '/pagar' : '/compras'))}>
                    <Texto v="legenda" cor="indigo" peso={500}>
                      {comContas ? 'Ver contas' : 'Ver compras'}
                    </Texto>
                  </Pressable>
                </Indicador>
              ) : null}
              {m.customersCount !== null ? (
                <Indicador largura={largura} rotulo={vocabLabel('Clientes', vocab)} valor={String(m.customersCount)} icone={Users} />
              ) : null}
              {m.lowStockCount !== null ? (
                <Indicador largura={largura} rotulo="Estoque baixo" valor={`${m.lowStockCount} ${m.lowStockCount === 1 ? vocab.product : vocab.products}`} icone={PackageOpen}>
                  <Pressable accessibilityRole="link" onPress={() => router.push(rota('/estoque'))}>
                    <Texto v="legenda" cor="indigo" peso={500}>
                      Ver estoque
                    </Texto>
                  </Pressable>
                </Indicador>
              ) : null}
            </ScrollView>

            <AtalhosDoPerfil />

            <Card className="gap-2">
              <Texto v="h4">Vendas por mês</Texto>
              {m.yearTotalCents > 0 ? (
                <BarrasMensais key={`${ano}-${mes}`} valores={m.yearByMonth} atual={mes - 1} />
              ) : (
                <Texto v="legenda" cor="inkSoft">
                  Sem vendas em {ano} ainda. Quando você vender, o gráfico aparece aqui.
                </Texto>
              )}
            </Card>

            {m.topProducts.length ? (
              <Card className="gap-3">
                <Texto v="h4">Mais vendidos no mês</Texto>
                <BarrasH dados={m.topProducts.map((p) => ({ nome: p.name, valor: p.totalCents }))} />
              </Card>
            ) : null}
          </>
        )}

        {novos.length ? (
          <Pressable accessibilityRole="button" onPress={() => router.push(rota('/avisos'))}>
            <Card className="flex-row items-center gap-3">
              <View className="h-11 w-11 items-center justify-center rounded-tile bg-lav-clara">
                <Icone icone={Bell} tamanho={22} cor="indigo" />
              </View>
              <View className="flex-1">
                <Texto v="corpo" peso={500}>
                  {novos.length} {novos.length === 1 ? 'aviso novo' : 'avisos novos'}
                </Texto>
                <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
                  {novos[0]?.title}
                </Texto>
              </View>
            </Card>
          </Pressable>
        ) : null}

        {dono && faltam.length ? (
          <Card className="gap-1">
            <Texto v="h4" className="mb-1">
              Primeiros passos
            </Texto>
            {passos.map((p) => (
              <Pressable key={p.rotulo} accessibilityRole="button" accessibilityState={{ checked: p.feito }} onPress={() => !p.feito && router.push(rota(p.rota))} className="min-h-touch flex-row items-center gap-3">
                <Icone icone={p.feito ? Check : Circle} tamanho={22} cor={p.feito ? 'sucessoInk' : 'inkSoft'} />
                <Texto v="corpo" cor={p.feito ? 'inkSoft' : 'ink'} style={p.feito ? { textDecorationLine: 'line-through' } : undefined}>
                  {p.rotulo}
                </Texto>
              </Pressable>
            ))}
          </Card>
        ) : null}

        {bio.disponivel ? (
          <Card className="flex-row items-center gap-3">
            <Icone icone={Fingerprint} cor="indigo" />
            <View className="flex-1">
              <Texto v="corpo" peso={500}>
                Bloqueio por digital ou rosto
              </Texto>
              <Texto v="legenda" cor="inkSoft">
                {bio.ativada ? 'Ligado. O app pede a digital ao abrir.' : 'Desligado.'}
              </Texto>
            </View>
            <Botao titulo={bio.ativada ? 'Desligar' : 'Ligar'} variante="secundario" onPress={() => void bio.definir(!bio.ativada)} />
          </Card>
        ) : null}
      </View>

      <Sheet aberta={escolhendo} aoFechar={() => setEscolhendo(false)} titulo="Escolher mês" descricao="Os números do painel seguem o mês e o ano escolhidos.">
        <View className="flex-row gap-3 pb-2">
          <Roda rotulo="Mês" itens={MESES.map((r, i) => ({ id: i + 1, rotulo: r }))} valor={mes} onChange={setMes} />
          <Roda rotulo="Ano" itens={Array.from({ length: 6 }, (_, i) => ({ id: agora.getFullYear() - 4 + i, rotulo: String(agora.getFullYear() - 4 + i) }))} valor={ano} onChange={setAno} />
        </View>
        <Botao titulo="Pronto" cheio tamanho="lg" onPress={() => setEscolhendo(false)} />
      </Sheet>
    </Page>
  );
}
