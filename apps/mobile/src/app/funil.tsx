import { FUNNEL_STAGES, formatBRL, whatsappLink, type FunnelStage } from '@evo/core';
import { useCustomerStats, useCustomers, useModules, useSetCustomerStage, useWritable, type Customer } from '@evo/data';
import { useRouter } from 'expo-router';
import { ArrowRightLeft, MessageCircle, Workflow } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Linking, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { textoErro } from '@/lib/erro';
import { concluido, toque } from '@/lib/haptica';
import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { Avatar, Botao, BotaoIcone, Busca, Card, ErroTela, ListaSkeleton, Sheet, Texto, Vazio, Portal, avisar, colors } from '@/ui/evo';

const ETAPAS: Record<FunnelStage, { descricao: string; cor: string }> = {
  talking: { descricao: 'Primeiro contato e orçamento', cor: colors.indigo },
  in_progress: { descricao: 'Pedido combinado, falta fechar', cor: colors.lavDeco },
  done: { descricao: 'Venda fechada', cor: colors.sucesso },
};
/** Cartões desenhados por etapa antes do "Ver mais" (as três colunas ficam montadas ao mesmo tempo). */
const LOTE = 40;
const dias = (desde: string) => Math.max(0, Math.floor((Date.now() - new Date(desde).getTime()) / 86_400_000));

/** Funil: três colunas lado a lado. Segurar o cartão arrasta até a etapa no alto; "Mover" faz o mesmo sem gesto. */
export default function Funil() {
  const { has, loading: carregandoModulos } = useModules();
  const escreve = useWritable();
  const { data = [], isLoading, isError, refetch } = useCustomers();
  const { data: compras } = useCustomerStats();
  const mover = useSetCustomerStage();
  const { width } = useWindowDimensions();
  const coluna = width - 32;
  const trilho = useRef<ComponentRef<typeof ScrollView>>(null);
  const abas = useRef<Partial<Record<FunnelStage, ComponentRef<typeof View> | null>>>({});
  const areas = useRef<{ etapa: FunnelStage; x: number; y: number; w: number; h: number }[]>([]);
  const [atual, setAtual] = useState(0);
  const [q, setQ] = useState('');
  const [lotes, setLotes] = useState<Partial<Record<FunnelStage, number>>>({});
  const [alvo, setAlvo] = useState<Customer | null>(null);
  const [arrastando, setArrastando] = useState<Customer | null>(null);
  const [sobre, setSobre] = useState<FunnelStage | null>(null);
  const x = useSharedValue(0);
  const y = useSharedValue(0);

  const ativos = useMemo(() => data.filter((c) => c.active), [data]);
  const daEtapa = (e: FunnelStage) => {
    const t = q.trim().toLowerCase();
    return ativos.filter((c) => c.stage === e && (!t || c.name.toLowerCase().includes(t))).sort((a, b) => b.stageSince.localeCompare(a.stageSince));
  };

  const etapaEm = (px: number, py: number) => areas.current.find((a) => px >= a.x && px <= a.x + a.w && py >= a.y - 12 && py <= a.y + a.h + 12)?.etapa ?? null;
  // O gesto não pode ser refeito no meio do arraste (a tela redesenha ao pegar o cartão): os cartões recebem
  // sempre estas mesmas funções, que leem as ações do momento.
  const acoes = useRef<AcoesArraste | null>(null);
  const [arraste] = useState<AcoesArraste>(() => ({
    comecar: (c) => acoes.current?.comecar(c),
    passar: (px, py) => acoes.current?.passar(px, py),
    soltar: (c, px, py) => acoes.current?.soltar(c, px, py),
    cancelar: () => acoes.current?.cancelar(),
  }));
  useEffect(() => {
    acoes.current = { comecar, passar: (px, py) => setSobre(etapaEm(px, py)), soltar, cancelar };
  });

  if (!carregandoModulos && !has('funnel'))
    return (
      <Page titulo="Funil" voltar>
        <Vazio icone={Workflow} titulo="O funil está desligado" texto="O dono pode ligar o módulo Funil em Mais, Módulos." />
      </Page>
    );

  const irPara = (i: number) => {
    setAtual(i);
    trilho.current?.scrollTo({ x: i * coluna, animated: true });
  };
  async function trocar(c: Customer, para: FunnelStage) {
    if (c.stage === para) return;
    try {
      await mover.mutateAsync({ id: c.id, stage: para });
      concluido();
      avisar(para === 'done' ? 'Cliente finalizado. Que tal registrar a venda?' : `${c.name} foi para ${FUNNEL_STAGES.find((s) => s.value === para)?.label}`);
    } catch (e) {
      avisar('Não deu para mover agora', { detalhe: textoErro(e), tom: 'erro' });
    }
  }
  function comecar(c: Customer) {
    toque();
    areas.current = [];
    for (const s of FUNNEL_STAGES) abas.current[s.value]?.measureInWindow((ax, ay, w, h) => areas.current.push({ etapa: s.value, x: ax, y: ay, w, h }));
    setArrastando(c);
  }
  function cancelar() {
    setArrastando(null);
    setSobre(null);
  }
  function soltar(c: Customer, px: number, py: number) {
    const e = etapaEm(px, py);
    cancelar();
    if (e) void trocar(c, e);
  }

  return (
    <>
      <Page
        titulo="Funil"
        sub="de clientes"
        voltar
        sticky={
          <View className="gap-3">
            <View accessibilityRole="tablist" accessibilityLabel="Etapas" className="flex-row gap-1 rounded-[18px] bg-white p-1">
              {FUNNEL_STAGES.map((s, i) => {
                const ativa = atual === i;
                return (
                  <Pressable
                    key={s.value}
                    ref={(v) => {
                      abas.current[s.value] = v;
                    }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: ativa }}
                    onPress={() => irPara(i)}
                    className={`min-h-12 flex-1 items-center justify-center rounded-[14px] px-1 ${sobre === s.value ? 'bg-lav-deco' : ativa ? 'bg-indigo' : ''}`}>
                    <Texto v="corpo" peso={500} cor={sobre === s.value ? 'ink' : ativa ? 'lavClara' : 'indigo'} style={{ fontSize: 13, lineHeight: 16 }} numberOfLines={1}>
                      {s.label}
                    </Texto>
                    <Texto v="dado" cor={sobre === s.value ? 'ink' : ativa ? 'lavSuave' : 'inkSoft'} style={{ fontSize: 12, lineHeight: 16 }}>
                      {ativos.filter((c) => c.stage === s.value).length}
                    </Texto>
                  </Pressable>
                );
              })}
            </View>
            {ativos.length > 8 ? <Busca valor={q} onChange={setQ} dica="Buscar cliente" /> : null}
          </View>
        }>
        {isLoading ? (
          <ListaSkeleton />
        ) : isError ? (
          <ErroTela texto="Não deu para carregar o funil." onTentar={() => void refetch()} />
        ) : (
          <>
            {escreve ? (
              <Texto v="legenda" cor="inkSoft" className="mb-2">
                Segure um cartão para arrastar até outra etapa, ou use o botão de mover.
              </Texto>
            ) : null}
            <ScrollView
              ref={trilho}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              scrollEnabled={!arrastando}
              scrollEventThrottle={32}
              onScroll={(e) => {
                const i = Math.round(e.nativeEvent.contentOffset.x / coluna);
                if (i !== atual && i >= 0 && i < FUNNEL_STAGES.length) setAtual(i);
              }}>
              {FUNNEL_STAGES.map((s) => {
                const lista = daEtapa(s.value);
                const quantos = lotes[s.value] ?? LOTE;
                return (
                  <View key={s.value} accessibilityLabel={`Coluna ${s.label}`} style={{ width: coluna }} className="gap-2 px-0.5">
                    <Texto v="legenda" cor="inkSoft" className="px-1">
                      {ETAPAS[s.value].descricao}
                    </Texto>
                    {lista.length === 0 ? (
                      <View className="rounded-card border-2 border-dashed border-indigo/15 px-4 py-10">
                        <Texto v="legenda" cor="inkSoft" className="text-center">
                          {q ? 'Ninguém com esse nome nesta etapa.' : 'Ninguém aqui. Arraste um cartão para cá.'}
                        </Texto>
                      </View>
                    ) : (
                      lista.slice(0, quantos).map((c) => (
                        <CartaoFunil key={c.id} c={c} totalCents={compras?.get(c.id)?.totalCents ?? 0} arrasta={escreve} apagado={arrastando?.id === c.id} x={x} y={y} arraste={arraste} onMover={() => setAlvo(c)} />
                      ))
                    )}
                    {lista.length > quantos ? <Botao titulo={`Ver mais ${Math.min(LOTE, lista.length - quantos)}`} variante="fantasma" onPress={() => setLotes({ ...lotes, [s.value]: quantos + LOTE })} /> : null}
                  </View>
                );
              })}
            </ScrollView>
          </>
        )}
      </Page>
      {arrastando ? (
        <Portal>
          <Fantasma x={x} y={y} largura={Math.min(260, coluna)} nome={arrastando.name} totalCents={compras?.get(arrastando.id)?.totalCents ?? 0} />
        </Portal>
      ) : null}
      <Sheet aberta={!!alvo} aoFechar={() => setAlvo(null)} titulo="Mover para…" descricao={alvo?.name}>
        <View className="gap-2 pb-2">
          {FUNNEL_STAGES.map((s) => {
            const aqui = alvo?.stage === s.value;
            return (
              <Pressable
                key={s.value}
                accessibilityRole="button"
                accessibilityState={{ disabled: aqui }}
                disabled={aqui}
                onPress={() => {
                  if (alvo) void trocar(alvo, s.value);
                  setAlvo(null);
                }}
                className={`min-h-16 flex-row items-center gap-3 rounded-card border border-line-light bg-white px-4 py-2 active:bg-lav-clara ${aqui ? 'opacity-50' : ''}`}>
                <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: ETAPAS[s.value].cor }} />
                <View className="flex-1">
                  <Texto v="corpo" peso={500}>
                    {s.label}
                  </Texto>
                  <Texto v="legenda" cor="inkSoft">
                    {aqui ? 'Etapa atual' : ETAPAS[s.value].descricao}
                  </Texto>
                </View>
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </>
  );
}

type Pos = SharedValue<number>;
type AcoesArraste = { comecar: (c: Customer) => void; passar: (x: number, y: number) => void; soltar: (c: Customer, x: number, y: number) => void; cancelar: () => void };

function CartaoFunil({ c, totalCents, arrasta, apagado, x, y, arraste, onMover }: { c: Customer; totalCents: number; arrasta: boolean; apagado: boolean; x: Pos; y: Pos; arraste: AcoesArraste; onMover: () => void }) {
  const router = useRouter();
  const wa = whatsappLink(c.phone, `Olá, ${c.name.split(' ')[0]}!`);
  const d = dias(c.stageSince);
  const gesto = useMemo(() => {
    const comecar = () => arraste.comecar(c);
    const soltar = (px: number, py: number) => arraste.soltar(c, px, py);
    const passar = arraste.passar;
    const cancelar = arraste.cancelar;
    return Gesture.Pan()
    .enabled(arrasta)
    .activateAfterLongPress(280)
    .onStart((e) => {
      x.set(e.absoluteX);
      y.set(e.absoluteY);
      scheduleOnRN(comecar);
    })
    .onUpdate((e) => {
      x.set(e.absoluteX);
      y.set(e.absoluteY);
      scheduleOnRN(passar, e.absoluteX, e.absoluteY);
    })
    .onFinalize((e, ok) => {
      if (ok) scheduleOnRN(soltar, e.absoluteX, e.absoluteY);
      else scheduleOnRN(cancelar);
    });
  }, [c, arrasta, arraste, x, y]);
  return (
    <Card className={`flex-row items-center p-0 ${apagado ? 'opacity-30' : ''}`}>
      <GestureDetector gesture={gesto}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${c.name}. Toque para abrir; segure para arrastar.`} onPress={() => router.push(rota(`/clientes/${c.id}`))} className="min-w-0 flex-1 rounded-card py-3.5 pl-3.5 active:bg-lav-clara">
          <Miolo nome={c.name} detalhe={`${formatBRL(totalCents)} · ${d === 0 ? 'hoje' : `${d} d nesta etapa`}`} />
        </Pressable>
      </GestureDetector>
      <View className="flex-row pr-1.5">
        {wa ? <BotaoIcone rotulo={`WhatsApp de ${c.name}`} icone={MessageCircle} cor="sucessoInk" onPress={() => void Linking.openURL(wa)} /> : null}
        {arrasta ? <BotaoIcone rotulo={`Mover ${c.name} para…`} icone={ArrowRightLeft} onPress={onMover} /> : null}
      </View>
    </Card>
  );
}

function Miolo({ nome, detalhe }: { nome: string; detalhe: string }) {
  return (
    <View className="flex-row items-center gap-3">
      <Avatar nome={nome} />
      <View className="min-w-0 flex-1">
        <Texto v="corpo" peso={500} numberOfLines={1} style={{ fontSize: 15 }}>
          {nome}
        </Texto>
        <Texto v="dado" cor="inkSoft" numberOfLines={1} style={{ fontSize: 13, lineHeight: 18 }}>
          {detalhe}
        </Texto>
      </View>
    </View>
  );
}

/** Cópia do cartão que segue o dedo, por cima de tudo e abaixo dele para não esconder a etapa. */
function Fantasma({ x, y, largura, nome, totalCents }: { x: Pos; y: Pos; largura: number; nome: string; totalCents: number }) {
  const estilo = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() - largura / 2 }, { translateY: y.get() + 14 }, { rotate: '1.5deg' }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: largura, pointerEvents: 'none' }, estilo]}>
      <Card className="border-2 border-lav-deco p-3.5">
        <Miolo nome={nome} detalhe={formatBRL(totalCents)} />
      </Card>
    </Animated.View>
  );
}
