import { CHARGE_METHOD_LABEL, CHARGE_STATUS_LABEL, chargeShareText, chargeStatus, formatBRL, formatDate, isoDay, whatsappLink } from '@evo/core';
import { useCancelCharge, useCharges } from '@evo/data';
import { useLocalSearchParams } from 'expo-router';
import { ExternalLink, MessageCircle, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Share, View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { TOM_COBRANCA } from '@/ui/cobranca/tom';
import { Aviso, Botao, Card, Confirmar, ErroTela, Selo, Skeleton, Texto } from '@/ui/evo';

function Codigo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <Card className="gap-1">
      <Texto v="legenda" cor="inkSoft">
        {rotulo}
      </Texto>
      <Texto v="num" selectable style={{ fontSize: 13, lineHeight: 18 }}>
        {valor}
      </Texto>
    </Card>
  );
}

export default function Cobranca() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, isError, refetch } = useCharges();
  const cancelar = useCancelCharge();
  const [confirmar, setConfirmar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const c = data?.find((x) => x.id === id);

  if (isLoading)
    return (
      <Page titulo="Cobrança" voltar semIcones>
        <Skeleton className="h-40 rounded-card" />
      </Page>
    );
  if (isError || !c)
    return (
      <Page titulo="Cobrança" voltar semIcones>
        <ErroTela texto={isError ? 'Não deu para abrir a cobrança.' : 'Cobrança não encontrada.'} onTentar={() => void refetch()} />
      </Page>
    );

  const s = chargeStatus(c, isoDay());
  const aberta = c.status === 'pending';
  const texto = chargeShareText({ customerName: c.customerName, amountLabel: formatBRL(c.amountCents), dueLabel: formatDate(c.dueOn), link: c.link, pixCode: c.pixCode });
  const wa = whatsappLink(c.customerPhone, texto);

  return (
    <Page titulo={`Cobrança nº ${c.number}`} voltar semIcones>
      <View className="gap-4">
        <Card className="gap-1">
          <View className="flex-row items-center justify-between">
            <Texto v="corpo">{c.customerName}</Texto>
            <Selo texto={CHARGE_STATUS_LABEL[s]} tom={TOM_COBRANCA[s]} />
          </View>
          <Texto v="num" style={{ fontSize: 32, lineHeight: 36 }}>
            {formatBRL(c.amountCents)}
          </Texto>
          <Texto v="legenda" cor="inkSoft">
            {CHARGE_METHOD_LABEL[c.method]} · vence {formatDate(c.dueOn)} · {c.description}
          </Texto>
        </Card>
        {c.environment === 'sandbox' ? <Aviso tom="info" texto="Ambiente de teste: ninguém é cobrado de verdade." /> : null}
        {c.status === 'paid' && c.paidAt ? (
          <Aviso tom="sucesso" texto={`Paga em ${formatDate(c.paidAt.slice(0, 10))}.${c.salePaymentId ? ' O fiado foi baixado sozinho.' : ''}`} />
        ) : null}
        {c.status === 'refunded' ? <Aviso tom="aviso" texto="Estornada no Asaas: o valor voltou para o cliente. Confira o fiado e o caixa." /> : null}
        {aberta && c.pixCode ? <Codigo rotulo="Pix copia e cola (toque e segure para copiar)" valor={c.pixCode} /> : null}
        {aberta && c.boletoLine ? <Codigo rotulo="Linha digitável (toque e segure para copiar)" valor={c.boletoLine} /> : null}
        {aberta ? (
          <View className="gap-2">
            {wa ? <Botao titulo="Mandar no WhatsApp" icone={MessageCircle} cheio onPress={() => void Linking.openURL(wa)} /> : null}
            <Botao titulo="Compartilhar" icone={Share2} variante="secundario" cheio onPress={() => void Share.share({ message: texto })} />
            {c.link ? <Botao titulo="Abrir página de pagamento" icone={ExternalLink} variante="fantasma" cheio onPress={() => void Linking.openURL(c.link!)} /> : null}
            <Botao titulo="Cancelar cobrança" variante="fantasma" cheio onPress={() => setConfirmar(true)} />
          </View>
        ) : null}
        {erro ? <Aviso tom="erro" texto={erro} /> : null}
      </View>
      <Confirmar
        aberta={confirmar}
        aoFechar={() => setConfirmar(false)}
        titulo={`Cancelar a cobrança nº ${c.number}?`}
        texto="A cobrança é cancelada também no Asaas e o link para de funcionar. Não dá para desfazer."
        rotuloConfirmar="Cancelar cobrança"
        carregando={cancelar.isPending}
        onConfirmar={() =>
          cancelar.mutate(c.id, {
            onSuccess: () => setConfirmar(false),
            onError: (e) => (setConfirmar(false), setErro(e instanceof Error ? e.message : 'Não deu para cancelar.')),
          })
        }
      />
    </Page>
  );
}
