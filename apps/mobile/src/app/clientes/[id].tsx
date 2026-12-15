import { customerIndicators, formatAddress, formatBRL, formatDate, formatDocument, mascararTelefone, whatsappLink } from '@evo/core';
import { useAddCustomerNote, useCustomer, useCustomerNotes, useCustomerTopProducts, useDeleteCustomerNote, useFeature, useModules, useSales, useSetCustomerActive, useSetCustomerRemindersPaused, useWritable } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MessageCircle, Pencil, ShoppingCart, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { recado } from '@/lib/recado';
import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { Pendencias } from '@/ui/clientes/Pendencias';
import { Aviso, Avatar, Botao, Campo, Card, ErroTela, Icone, Interruptor, Linha, LinhaBotoes, Selo, Skeleton, Texto } from '@/ui/evo';

function Dado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <Card className="min-w-[45%] flex-1">
      <Texto v="legenda" cor="inkSoft">
        {rotulo}
      </Texto>
      <Texto v="h4">{valor}</Texto>
    </Card>
  );
}

function Titulo({ children }: { children: string }) {
  return (
    <Texto v="tag" cor="inkSoft" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
      {children}
    </Texto>
  );
}

function Anotacoes({ id }: { id: string }) {
  const { data: notas = [] } = useCustomerNotes(id);
  const add = useAddCustomerNote();
  const apagar = useDeleteCustomerNote();
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const salvar = async () => {
    if (!texto.trim()) return;
    setErro(null);
    try {
      await add.mutateAsync({ customerId: id, body: texto.trim() });
      setTexto('');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para salvar.');
    }
  };
  return (
    <View className="gap-3">
      <Titulo>Anotações de atendimento</Titulo>
      <Campo rotulo="Nova anotação" value={texto} onChangeText={setTexto} multiline maxLength={1000} placeholder="O que combinou ou o cliente pediu" />
      {erro ? <Aviso tom="erro" texto={erro} /> : null}
      <Botao titulo="Salvar anotação" variante="secundario" carregando={add.isPending} onPress={() => void salvar()} />
      {notas.length === 0 ? (
        <Texto v="legenda" cor="inkSoft">
          Nenhuma anotação ainda.
        </Texto>
      ) : null}
      {notas.map((n) => (
        <Card key={n.id} className="gap-1.5">
          <Texto v="corpo" style={{ fontSize: 15 }}>
            {n.body}
          </Texto>
          <View className="flex-row items-center justify-between">
            <Texto v="legenda" cor="inkSoft">
              {formatDate(n.createdAt)}
            </Texto>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Apagar anotação"
              onPress={() => apagar.mutate({ id: n.id, customerId: id }, { onError: (e) => setErro(e.message) })}
              className="h-11 w-11 items-center justify-center"
            >
              <Icone icone={Trash2} tamanho={18} cor="inkSoft" />
            </Pressable>
          </View>
        </Card>
      ))}
    </View>
  );
}

/** Pausar os lembretes de cobrança deste cliente (F4 T8). */
function LembretesCliente({ clienteId, pausado }: { clienteId: string; pausado: boolean }) {
  const permitido = useFeature('lembretes-whatsapp');
  const pausar = useSetCustomerRemindersPaused();
  if (!permitido) return null;
  return (
    <Card>
      <Interruptor
        rotulo="Lembretes de cobrança"
        dica={pausado ? 'Pausados: este cliente não entra na fila.' : 'Entra na fila de lembretes do WhatsApp.'}
        valor={!pausado}
        desabilitado={pausar.isPending}
        onChange={(on) => pausar.mutate({ customerId: clienteId, paused: !on })}
      />
    </Card>
  );
}

export default function FichaCliente() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { has } = useModules();
  const escreve = useWritable();
  const reativar = useSetCustomerActive();
  const historico = has('customer_history') && has('sales');
  const { data: c, isLoading, isError, refetch } = useCustomer(id ?? null);
  const vendas = useSales({ customerId: historico ? (id ?? null) : null, limit: 200 });
  const lista = useMemo(() => (historico ? (vendas.data ?? []) : []), [historico, vendas.data]);
  const ind = useMemo(() => customerIndicators(lista), [lista]);
  const maisComprados = useCustomerTopProducts(id ?? null, historico);

  if (isLoading)
    return (
      <Page titulo="Cliente" voltar>
        <Skeleton className="h-40 rounded-card" />
      </Page>
    );
  if (isError || !c)
    return (
      <Page titulo="Cliente" voltar>
        <ErroTela texto="Não deu para abrir o cliente." onTentar={() => void refetch()} />
      </Page>
    );
  const wa = whatsappLink(c.phone, `Olá, ${c.name.split(' ')[0]}!`);
  const endereco = formatAddress(c.address);

  return (
    <Page titulo={c.name} voltar>
      <View className="gap-5">
        <View className="flex-row items-center gap-3">
          <Avatar nome={c.name} tamanho={56} />
          <View className="min-w-0 flex-1 gap-0.5">
            <Texto v="h4" numberOfLines={2}>
              {c.name}
            </Texto>
            <Texto v="legenda" cor="inkSoft">
              {c.phone ? mascararTelefone(c.phone) : 'Sem telefone'}
            </Texto>
          </View>
        </View>
        <LinhaBotoes>
          {wa ? <Botao titulo="WhatsApp" icone={MessageCircle} variante="secundario" onPress={() => void Linking.openURL(wa)} /> : null}
          <Botao titulo="Editar" icone={Pencil} variante="fantasma" onPress={() => router.push({ pathname: '/clientes/form', params: { id: c.id } })} />
        </LinhaBotoes>
        {!c.active ? (
          <Aviso tom="aviso" texto="Cliente inativo: não aparece na lista nem na venda. O histórico continua aqui.">
            {escreve ? (
              <Botao titulo="Reativar cliente" variante="secundario" carregando={reativar.isPending} onPress={() => void reativar.mutateAsync({ id: c.id, active: true }).catch(() => undefined)} />
            ) : null}
          </Aviso>
        ) : null}
        {has('sales') && c.active && escreve ? (
          <Botao
            titulo="Registrar venda"
            icone={ShoppingCart}
            cheio
            tamanho="lg"
            onPress={() => {
              recado.deixarCliente({ id: c.id, name: c.name });
              router.push(rota('/vendas/nova'));
            }}
          />
        ) : null}
        {historico ? (
          <View className="flex-row flex-wrap gap-3">
            <Dado rotulo="Compras" valor={String(ind.purchases)} />
            <Dado rotulo="Total gasto" valor={formatBRL(ind.totalCents)} />
            <Dado rotulo="Ticket médio" valor={formatBRL(ind.avgTicketCents)} />
            <Dado rotulo="Última compra" valor={ind.lastPurchaseAt ? formatDate(ind.lastPurchaseAt) : '—'} />
          </View>
        ) : null}
        <Card className="gap-1">
          {c.email ? <Texto v="corpo">{c.email}</Texto> : null}
          {c.document ? <Texto v="corpo">{formatDocument(c.document)}</Texto> : null}
          {endereco ? (
            <Texto v="legenda" cor="inkSoft">
              {endereco}
            </Texto>
          ) : null}
          {c.tags.length ? (
            <View className="flex-row flex-wrap gap-1.5 pt-1.5">
              {c.tags.map((t) => (
                <Selo key={t} texto={t} tom="indigo" />
              ))}
            </View>
          ) : null}
          {c.notes ? (
            <Texto v="legenda" cor="inkSoft" className="pt-2">
              {c.notes}
            </Texto>
          ) : null}
          {!c.email && !c.document && !endereco && !c.tags.length && !c.notes ? (
            <Texto v="legenda" cor="inkSoft">
              Só nome e telefone cadastrados. Toque em Editar para completar.
            </Texto>
          ) : null}
        </Card>
        <Pendencias clienteId={c.id} />
        <LembretesCliente clienteId={c.id} pausado={c.remindersPaused} />
        {historico && maisComprados.data?.length ? (
          <Card className="gap-1.5">
            <Texto v="corpo" peso={600}>
              Mais comprados
            </Texto>
            {maisComprados.data.map((p) => (
              <View key={p.productId} className="flex-row justify-between gap-3">
                <Texto v="corpo" cor="inkSoft" style={{ flex: 1, fontSize: 15 }} numberOfLines={1}>
                  {p.name}
                </Texto>
                <Texto v="dado" style={{ fontSize: 15 }}>
                  {p.quantity} un.
                </Texto>
              </View>
            ))}
          </Card>
        ) : null}
        {has('customer_history') ? <Anotacoes id={c.id} /> : null}
        {historico ? (
          <View className="gap-2">
            <Titulo>Histórico de compras</Titulo>
            {vendas.isError ? (
              <ErroTela texto="Não deu para carregar as compras." onTentar={() => void vendas.refetch()} />
            ) : lista.length === 0 ? (
              <Texto v="legenda" cor="inkSoft">
                {vendas.isLoading ? 'Carregando…' : 'Nenhuma compra ainda.'}
              </Texto>
            ) : (
              lista.map((s) => (
                <Linha
                  key={s.id}
                  titulo={`#${s.number} · ${formatDate(s.soldAt)}`}
                  detalhe={s.items.map((i) => i.description).join(', ')}
                  apagado={s.status === 'canceled'}
                  direita={
                    s.status === 'canceled' ? (
                      <Selo texto="Cancelada" tom="erro" />
                    ) : (
                      <Texto v="dado" peso={500}>
                        {formatBRL(s.totalCents)}
                      </Texto>
                    )
                  }
                  onPress={() => router.push(rota(`/vendas/${s.id}`))}
                />
              ))
            )}
          </View>
        ) : null}
      </View>
    </Page>
  );
}
