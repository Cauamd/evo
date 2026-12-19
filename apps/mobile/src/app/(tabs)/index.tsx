import { deltaPercent, formatBRL, saudacao, vocabLabel } from '@evo/core';
import { useAuth, useBusinessProfile, useCompany, useCompanyProfile, useDashboardMetrics, useFeature, useFirstSteps, useModules, useNotifications, usePermissions, useSalesBreakdown, useSalesSummary, useVocab } from '@evo/data';
import { useRouter } from 'expo-router';
import { Bell, CalendarDays, Check, CircleAlert, Circle, Fingerprint, TrendingUp, Users, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { useBiometria } from '@/lib/biometria';
import { useFilaVendas } from '@/lib/fila-vendas';
import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { FaixaPlano } from '@/ui/casca/FaixaPlano';
import { nomeDoUsuario } from '@/ui/casca/ContaSheet';
import { AtalhosDoPerfil } from '@/ui/inicio/AtalhosDoPerfil';
import { MeuPainel } from '@/ui/inicio/MeuPainel';
import { SeletorUnidade } from '@/ui/inicio/SeletorUnidade';
import { AtalhosRapidos, Carrossel, MaisVendidos, PorCategoria } from '@/ui/inicio/Painel';
import { BarrasMensais, Botao, Card, Chips, Icone, Indicador, Roda, Sheet, Skeleton, Texto, TituloSecao, Vazio } from '@/ui/evo';
import { MarcaEmpresa } from '@/ui/marca/Marca';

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
  const doAno = useSalesBreakdown({ from: `${ano}-01-01`, to: `${ano}-12-31`, group: 'month' }, comPainel);
  const [metrica, setMetrica] = useState<'faturado' | 'lucro'>('faturado');
  const entrou = doMes.data?.receivedCents ?? null;
  const avisos = useNotifications();
  const { pendentes } = useFilaVendas();
  const bio = useBiometria();
  const perfil = useCompanyProfile();
  const negocio = useBusinessProfile();
  const vocab = useVocab();
  // Sem depender do Painel (D2): o banco só conta o que já existe (a web usa o mesmo hook).
  const feitos = useFirstSteps().data;
  const { width } = useWindowDimensions();
  const largura = Math.round((width - 32) * 0.85);
  const dono = active?.role === 'owner';

  const primeiroNome = (nomeDoUsuario(user).split(' ')[0] ?? '').split('@')[0] ?? '';
  const novos = (avisos.data ?? []).filter((n) => !n.read);
  const m = metricas.data;
  const variacao = m ? deltaPercent(m.monthTotalCents, m.prevTotalCents) : null;

  // Lucro por mês só existe para quem vê custo.
  const lucroPorMes = Array.from({ length: 12 }, (_, i) => {
    const x = doAno.data?.byPeriod.find((b) => b.period.slice(0, 7) === `${ano}-${String(i + 1).padStart(2, '0')}`);
    return x ? x.totalCents - (x.costCents ?? 0) : 0;
  });
  const verLucro = metrica === 'lucro' && !!m && m.yearProfitCents !== null;

  const passos = [
    { rotulo: 'Cadastrar o primeiro produto', feito: !!feitos?.produto, rota: '/produtos/form', visivel: feitos?.produto != null },
    { rotulo: 'Cadastrar o primeiro cliente', feito: !!feitos?.cliente, rota: '/clientes/form', visivel: feitos?.cliente != null },
    { rotulo: 'Fazer a primeira venda', feito: !!feitos?.venda, rota: '/vendas/nova', visivel: feitos?.venda != null },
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
            <MarcaEmpresa />
            <Botao titulo={`${MESES[mes - 1]} de ${ano}`} variante="escuro" icone={CalendarDays} onPress={() => setEscolhendo(true)} />
          </View>
        ) : (
          <MarcaEmpresa />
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
            <Carrossel largura={largura}>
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
            </Carrossel>

            <AtalhosRapidos acabando={has('stock') ? m.lowStockCount : null} funil={has('funnel') && canScreen('funnel')} />

            <AtalhosDoPerfil />

            <View>
              <TituloSecao>Vendas por mês</TituloSecao>
              <Card className="gap-3">
                {m.yearProfitCents !== null ? (
                  <Chips
                    rotulo="Métrica do gráfico"
                    quebrar
                    valor={metrica}
                    onChange={setMetrica}
                    opcoes={[
                      { id: 'faturado', rotulo: 'Faturamento' },
                      { id: 'lucro', rotulo: 'Lucro' },
                    ]}
                  />
                ) : null}
                {m.yearTotalCents > 0 ? (
                  <>
                    <BarrasMensais key={`${ano}-${mes}`} valores={verLucro ? lucroPorMes : m.yearByMonth} atual={mes - 1} rotuloUnidade={verLucro ? 'de lucro' : 'faturado'} />
                    <Texto v="legenda" cor="inkSoft">
                      Toque nas barras para ver o valor de cada mês.
                    </Texto>
                  </>
                ) : (
                  <Texto v="legenda" cor="inkSoft">
                    Sem vendas em {ano} ainda. Quando você vender, o gráfico aparece aqui.
                  </Texto>
                )}
              </Card>

              <TituloSecao acao={<Texto v="legenda" cor="inkSoft">em {ano}</Texto>}>Mais vendidos</TituloSecao>
              {doAno.data ? <MaisVendidos itens={doAno.data.topProducts.slice(0, 5)} /> : <Skeleton className="h-40 rounded-card" />}

              <TituloSecao acao={<Texto v="legenda" cor="inkSoft">em {ano}</Texto>}>Vendas por categoria</TituloSecao>
              {doAno.data ? <PorCategoria categorias={doAno.data.byCategory} /> : <Skeleton className="h-40 rounded-card" />}
            </View>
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
