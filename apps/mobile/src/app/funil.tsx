import { FUNNEL_STAGES, mascararTelefone, whatsappLink, type FunnelStage } from '@evo/core';
import { useCustomers, useModules, useSetCustomerStage, useWritable, type Customer } from '@evo/data';
import { useRouter } from 'expo-router';
import { Clock, MessageCircle, MoveRight, Workflow } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Linking, View } from 'react-native';

import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, Avatar, Botao, Busca, Card, Chips, ErroTela, Icone, ListaSkeleton, Sheet, Texto, Vazio } from '@/ui/evo';

const diasParado = (desde: string) => Math.max(0, Math.floor((Date.now() - new Date(desde).getTime()) / 86_400_000));

/** Funil de clientes: uma aba por etapa, com contador. "Mover para…" troca a etapa (sem arrastar). */
export default function Funil() {
  const router = useRouter();
  const { has, loading: carregandoModulos } = useModules();
  const escreve = useWritable();
  const { data = [], isLoading, isError, refetch, isRefetching } = useCustomers();
  const mover = useSetCustomerStage();
  const [etapa, setEtapa] = useState<FunnelStage>('talking');
  const [q, setQ] = useState('');
  const [alvo, setAlvo] = useState<Customer | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const ativos = useMemo(() => data.filter((c) => c.active), [data]);
  const lista = useMemo(
    () =>
      ativos
        .filter((c) => c.stage === etapa)
        .filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => a.stageSince.localeCompare(b.stageSince)),
    [ativos, etapa, q],
  );

  if (!carregandoModulos && !has('funnel'))
    return (
      <Page titulo="Funil" voltar>
        <Vazio icone={Workflow} titulo="O funil está desligado" texto="O dono pode ligar o módulo Funil em Mais, Módulos." />
      </Page>
    );

  const trocar = async (para: FunnelStage) => {
    if (!alvo) return;
    setErro(null);
    try {
      await mover.mutateAsync({ id: alvo.id, stage: para });
      setAlvo(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para mover agora.');
    }
  };

  return (
    <>
      <PageLista
        titulo="Funil"
        voltar
        hero={
          <Chips
            rotulo="Etapa do funil"
            quebrar
            valor={etapa}
            onChange={setEtapa}
            opcoes={FUNNEL_STAGES.map((s) => ({ id: s.value, rotulo: s.label, contagem: ativos.filter((c) => c.stage === s.value).length }))}
          />
        }
        sticky={<Busca valor={q} onChange={setQ} dica="Buscar cliente" />}
        data={lista}
        keyExtractor={(c) => c.id}
        onRefresh={() => void refetch()}
        refreshing={isRefetching}
        vazio={
          isLoading ? (
            <ListaSkeleton />
          ) : isError ? (
            <ErroTela texto="Não deu para carregar o funil." onTentar={() => void refetch()} />
          ) : (
            <Vazio icone={Workflow} titulo={q ? 'Ninguém com esse nome' : 'Ninguém nesta etapa'} texto={q ? 'Confira o que digitou.' : 'Mova clientes para cá a partir de outra etapa ou cadastre um cliente novo.'} />
          )
        }
        renderItem={({ item: c }) => {
          const dias = diasParado(c.stageSince);
          const wa = whatsappLink(c.phone, `Olá, ${c.name.split(' ')[0]}!`);
          return (
            <Card className="gap-3">
              <View className="flex-row items-center gap-3">
                <Avatar nome={c.name} />
                <View className="min-w-0 flex-1">
                  <Texto v="corpo" peso={500} numberOfLines={1} onPress={() => router.push(rota(`/clientes/${c.id}`))}>
                    {c.name}
                  </Texto>
                  <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
                    {c.phone ? mascararTelefone(c.phone) : 'Sem telefone'}
                  </Texto>
                </View>
              </View>
              <View className="flex-row items-center gap-1.5">
                <Icone icone={Clock} tamanho={14} cor={c.stage === 'talking' && dias >= 5 ? 'avisoInk' : 'inkSoft'} />
                <Texto v="legenda" cor={c.stage === 'talking' && dias >= 5 ? 'avisoInk' : 'inkSoft'}>
                  {dias === 0 ? 'Entrou hoje nesta etapa' : `Há ${dias} ${dias === 1 ? 'dia' : 'dias'} nesta etapa`}
                </Texto>
              </View>
              <View className="flex-row flex-wrap gap-2">
                {escreve ? <Botao titulo="Mover para…" icone={MoveRight} variante="secundario" onPress={() => (setAlvo(c), setErro(null))} /> : null}
                {wa ? <Botao titulo="WhatsApp" icone={MessageCircle} variante="fantasma" onPress={() => void Linking.openURL(wa)} /> : null}
              </View>
            </Card>
          );
        }}
      />
      <Sheet aberta={!!alvo} aoFechar={() => setAlvo(null)} titulo={`Mover ${alvo?.name ?? ''}`} descricao="Escolha a nova etapa no funil.">
        <View className="gap-3 pb-2">
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          {FUNNEL_STAGES.map((s) => (
            <Botao key={s.value} titulo={s.label} variante={alvo?.stage === s.value ? 'fantasma' : 'secundario'} cheio tamanho="lg" desabilitado={alvo?.stage === s.value} carregando={mover.isPending} onPress={() => void trocar(s.value)} />
          ))}
        </View>
      </Sheet>
    </>
  );
}
