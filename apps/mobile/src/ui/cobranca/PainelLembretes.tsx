import { REMINDER_KIND_LABEL, TEMPLATE_VARS, checkReminderSettings, fillTemplate, formatBRL, formatDate, formatDateTime, isoDay, whatsappLink, type ReminderKind, type ReminderSettings } from '@evo/core';
import {
  useCharges,
  useCustomers,
  usePermissions,
  useReceivables,
  useReminderQueue,
  useReminderSettings,
  useRemindersToday,
  useSetCustomerRemindersPaused,
  useSetReminderSettings,
  useSetReminderStatus,
  type ReminderItem,
  type ReminderQueueItem,
} from '@evo/data';
import { MessageCircle, Pause, Play } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { Aviso, Botao, Campo, Card, Chips, ErroTela, Interruptor, ListaSkeleton, MiniBotao, Nota, Selo, Texto, TituloSecao, avisar, type TomSelo } from '@/ui/evo';

const FILA: Record<ReminderQueueItem['status'], { texto: string; tom: TomSelo }> = {
  pending: { texto: 'Agendado', tom: 'info' },
  sent: { texto: 'Enviado', tom: 'sucesso' },
  skipped: { texto: 'Pulado', tom: 'neutro' },
  canceled: { texto: 'Cancelado', tom: 'neutro' },
};
const primeiroNome = (n: string) => n.split(' ')[0] ?? n;
/** Lembrete que ficou para trás usa a mensagem do dia de hoje: conta vencida não sai como "hoje vence". */
const tipoDeHoje = (r: ReminderItem): ReminderKind => (r.dueOn < isoDay() ? 'after' : r.dueOn === isoDay() ? 'due' : r.kind);
const TIPOS: ReminderKind[] = ['before', 'due', 'after'];

/** Lembretes no WhatsApp (ADR 0028): a fila de hoje, as regras, as mensagens e o que já saiu. Nada sai sozinho. */
export function PainelLembretes() {
  const { isOwner } = usePermissions();
  const regras = useReminderSettings();
  const fila = useRemindersToday();
  // reminders_today refaz a fila; só depois dela a lista completa está em dia.
  const todos = useReminderQueue({ enabled: fila.isSuccess });
  const { data: clientes = [] } = useCustomers();
  const status = useSetReminderStatus();

  if (fila.isLoading || regras.isLoading) return <ListaSkeleton />;
  if (fila.isError || regras.isError || !regras.data) return <ErroTela texto="Não deu para carregar os lembretes." onTentar={() => void Promise.all([fila.refetch(), regras.refetch()])} />;
  const s = regras.data;
  const itens = fila.data ?? [];
  const pendentes = itens.filter((r) => r.status === 'pending').length;
  const mudar = (id: string, para: 'sent' | 'skipped' | 'pending') => status.mutate({ id, status: para }, { onError: (e) => avisar('Não deu para atualizar', { detalhe: textoErro(e), tom: 'erro' }) });

  return (
    <View>
      <Nota texto="Você toca, o WhatsApp abre com a mensagem pronta. Quem manda é você, do seu número: nada sai sozinho." />
      <TituloSecao acao={<Selo texto={`${pendentes} para mandar`} tom={pendentes ? 'aviso' : 'neutro'} />}>Para mandar hoje</TituloSecao>
      {itens.length === 0 ? (
        <Card>
          <Texto v="legenda" cor="inkSoft">
            {s.enabled ? `Nada para mandar hoje. Os lembretes entram aqui às ${s.sendAt}.` : 'Os lembretes estão desligados nas regras abaixo.'}
          </Texto>
        </Card>
      ) : (
        <View className="gap-2.5">
          {itens.map((r) => (
            <CartaoLembrete key={r.id} r={r} s={s} onMudar={(para) => mudar(r.id, para)} />
          ))}
        </View>
      )}
      {isOwner ? <Regras key={JSON.stringify(s)} inicial={s} /> : null}
      <TituloSecao>Fila de envios</TituloSecao>
      {todos.isError ? (
        <ErroTela texto="Não deu para carregar a fila." onTentar={() => void todos.refetch()} />
      ) : !todos.data?.length ? (
        <Texto v="legenda" cor="inkSoft">
          Quando houver fiado ou cobrança em aberto, os lembretes aparecem aqui.
        </Texto>
      ) : (
        <Card className="px-4 py-1">
          {todos.data.map((l, i) => (
            <View key={l.id} className={`flex-row items-center gap-2 py-2.5 ${i ? 'border-t border-line-light' : ''}`}>
              <View className="min-w-0 flex-1">
                <Texto v="corpo" numberOfLines={1} style={{ fontSize: 14 }}>
                  {clientes.find((c) => c.id === l.customerId)?.name ?? 'Cliente'}
                </Texto>
                <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
                  {REMINDER_KIND_LABEL[l.kind]} · {formatDateTime(l.sentAt ?? l.scheduledAt)}
                </Texto>
              </View>
              <Selo texto={FILA[l.status].texto} tom={FILA[l.status].tom} />
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}

function CartaoLembrete({ r, s, onMudar }: { r: ReminderItem; s: ReminderSettings; onMudar: (para: 'sent' | 'skipped' | 'pending') => void }) {
  const tipo = tipoDeHoje(r);
  const texto = fillTemplate(s.templates[tipo], { cliente: primeiroNome(r.customerName), valor: formatBRL(r.amountCents), vencimento: formatDate(r.dueOn), link: r.link });
  const wa = whatsappLink(r.customerPhone, texto);
  const enviado = r.status === 'sent';
  return (
    <Card className={`gap-2 ${enviado ? 'opacity-70' : ''}`}>
      <View className="flex-row items-start justify-between gap-2">
        <Texto v="corpo" peso={500} style={{ flex: 1 }}>
          {r.customerName} · {formatBRL(r.amountCents)}
        </Texto>
        <Selo texto={enviado ? 'Enviado' : REMINDER_KIND_LABEL[tipo]} tom={enviado ? 'sucesso' : tipo === 'after' ? 'erro' : 'aviso'} />
      </View>
      <Texto v="legenda" cor="inkSoft">
        {r.origin} · vence {formatDate(r.dueOn)}
      </Texto>
      <Texto v="legenda">{texto}</Texto>
      {!wa && !enviado ? (
        <Texto v="legenda" cor="erroInk">
          Cliente sem celular cadastrado.
        </Texto>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        {enviado ? (
          <MiniBotao titulo="Desfazer" onPress={() => onMudar('pending')} />
        ) : (
          <>
            {wa ? (
              <MiniBotao
                titulo="Mandar"
                tom="cheio"
                icone={MessageCircle}
                rotulo={`Mandar lembrete para ${r.customerName}`}
                onPress={() => {
                  void Linking.openURL(wa).then(
                    () => onMudar('sent'),
                    () => avisar('Não deu para abrir o WhatsApp', { tom: 'erro' }),
                  );
                }}
              />
            ) : null}
            <MiniBotao titulo="Pular" rotulo={`Pular lembrete de ${r.customerName}`} onPress={() => onMudar('skipped')} />
          </>
        )}
      </View>
    </Card>
  );
}

/** Pausar por cliente: só quem tem fiado ou cobrança em aberto ou já está pausado. */
function PausarPorCliente() {
  const { data: clientes = [] } = useCustomers();
  const { data: fiados = [] } = useReceivables();
  const { data: cobrancas = [] } = useCharges();
  const pausar = useSetCustomerRemindersPaused();
  const ids = new Set([...fiados.map((r) => r.customerId), ...cobrancas.filter((c) => c.status === 'pending').map((c) => c.customerId)]);
  const lista = clientes.filter((c) => ids.has(c.id) || c.remindersPaused);
  if (!lista.length) return null;
  return (
    <View className="gap-2">
      <Texto v="corpo" peso={500} style={{ fontSize: 14 }}>
        Pausar por cliente
      </Texto>
      <View className="flex-row flex-wrap gap-2">
        {lista.map((c) => (
          <MiniBotao
            key={c.id}
            titulo={`${primeiroNome(c.name)}${c.remindersPaused ? ' (pausado)' : ''}`}
            icone={c.remindersPaused ? Play : Pause}
            rotulo={`${c.remindersPaused ? 'Retomar' : 'Pausar'} lembretes de ${c.name}`}
            onPress={() => pausar.mutate({ customerId: c.id, paused: !c.remindersPaused }, { onError: (e) => avisar('Não deu para mudar', { detalhe: textoErro(e), tom: 'erro' }) })}
          />
        ))}
      </View>
    </View>
  );
}

function Regras({ inicial }: { inicial: ReminderSettings }) {
  const salvar = useSetReminderSettings();
  const [s, setS] = useState(inicial);
  const [antes, setAntes] = useState(String(inicial.daysBefore));
  const [depois, setDepois] = useState(String(inicial.daysAfter));
  const [tipo, setTipo] = useState<ReminderKind>('before');
  const [erro, setErro] = useState<string | null>(null);
  const atual: ReminderSettings = { ...s, daysBefore: Number(antes || 0), daysAfter: Number(depois || 0) };
  const mudou = JSON.stringify(atual) !== JSON.stringify(inicial);
  const exemplo = { cliente: 'Marina', valor: formatBRL(18000), vencimento: formatDate(isoDay()), link: 'https://pagar.exemplo/abc' };
  const hora = (t: string) => {
    const d = t.replace(/\D/g, '').slice(0, 4);
    setS({ ...s, sendAt: d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d });
  };
  const gravar = () => {
    const e = checkReminderSettings(atual);
    setErro(e);
    if (!e) salvar.mutate(atual, { onSuccess: () => avisar('Regras salvas', { detalhe: 'A fila foi refeita.' }), onError: (x) => setErro(textoErro(x)) });
  };
  return (
    <>
      <TituloSecao>Quando avisar</TituloSecao>
      <Card className="gap-3">
        <Interruptor rotulo="Montar a fila de lembretes" valor={s.enabled} onChange={(v) => setS({ ...s, enabled: v })} />
        <Interruptor rotulo="Avisar no dia do vencimento" valor={s.onDue} onChange={(v) => setS({ ...s, onDue: v })} />
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Campo rotulo="Dias antes" keyboardType="number-pad" mono maxLength={2} value={antes} onChangeText={(t) => setAntes(t.replace(/\D/g, ''))} dica="0 não avisa" />
          </View>
          <View className="flex-1">
            <Campo rotulo="Dias depois" keyboardType="number-pad" mono maxLength={2} value={depois} onChangeText={(t) => setDepois(t.replace(/\D/g, ''))} dica="0 não avisa" />
          </View>
          <View className="flex-1">
            <Campo rotulo="Horário" keyboardType="number-pad" mono maxLength={5} placeholder="09:00" value={s.sendAt} onChangeText={hora} />
          </View>
        </View>
        <PausarPorCliente />
      </Card>
      <TituloSecao>Mensagens</TituloSecao>
      <Card className="gap-3">
        <Chips rotulo="Tipo de mensagem" quebrar valor={tipo} onChange={setTipo} opcoes={TIPOS.map((k) => ({ id: k, rotulo: REMINDER_KIND_LABEL[k] }))} />
        <Campo
          rotulo={`Modelo: ${REMINDER_KIND_LABEL[tipo].toLowerCase()}`}
          multiline
          maxLength={600}
          value={s.templates[tipo]}
          onChangeText={(t) => setS({ ...s, templates: { ...s.templates, [tipo]: t } })}
          dica={`Variáveis: ${TEMPLATE_VARS.join(' ')}. Sem cobrança, a frase com {link} sai da mensagem.`}
        />
        <PreviaWhats texto={fillTemplate(s.templates[tipo], exemplo)} hora={s.sendAt} />
      </Card>
      <View className="mt-4 gap-3">
        {erro ? <Aviso tom="erro" texto={erro} /> : null}
        <Botao titulo="Salvar regras" tamanho="lg" cheio desabilitado={!mudou} carregando={salvar.isPending} onPress={gravar} />
      </View>
    </>
  );
}

/** Balão como o cliente vai ver no WhatsApp. */
function PreviaWhats({ texto, hora }: { texto: string; hora: string }) {
  return (
    <View accessible accessibilityLabel={`Prévia da mensagem no WhatsApp: ${texto}`} style={{ backgroundColor: '#E9E2D8', borderRadius: 16, padding: 12 }}>
      <View style={{ alignSelf: 'flex-end', maxWidth: '88%', backgroundColor: '#D9FDD3', borderRadius: 10, borderTopRightRadius: 0, paddingHorizontal: 12, paddingVertical: 8 }}>
        <Texto v="corpo" style={{ fontSize: 14, lineHeight: 20, color: '#111b21' }}>
          {texto}
        </Texto>
        <Texto v="legenda" className="text-right" style={{ fontSize: 11, lineHeight: 16, color: '#667781' }}>
          {hora} ✓✓
        </Texto>
      </View>
    </View>
  );
}
