import {
  PAYMENT_METHODS,
  QUOTE_STATUS_LABEL,
  addDays,
  formatBRL,
  formatDate,
  formatQuantity,
  isoDay,
  quoteEffectiveStatus,
  quotePublicUrl,
  quoteWhatsAppMessage,
  whatsappShareLink,
  type PaymentMethod,
} from '@evo/core';
import {
  useCompany,
  useConvertQuote,
  useModules,
  useQuotes,
  useWritable,
  type Quote,
} from '@evo/data';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { FileText, MessageCircle, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { rota } from '@/lib/ir';
import { webBase } from '@/lib/web-url';
import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import {
  Aviso,
  Botao,
  Chip,
  Deslizavel,
  ErroTela,
  Linha,
  ListaSkeleton,
  Selo,
  Sheet,
  Texto,
  Vazio,
  type TomSelo,
} from '@/ui/evo';

/** Orçamentos: lista, criação e edição (tocar), detalhe com "Virar venda" (aprovado) e envio do link pelo WhatsApp (deslizar). */
export default function Orcamentos() {
  const { modules, has } = useModules();
  const [aberto, setAberto] = useState<Quote | null>(null);
  const { active } = useCompany();
  const { data = [], isLoading, isError, refetch, isRefetching } = useQuotes();
  const hoje = isoDay();
  const router = useRouter();
  const escreve = useWritable();

  if (!modules.includes('quotes'))
    return (
      <Page titulo="Orçamentos" voltar>
        <Vazio
          icone={FileText}
          titulo="Orçamentos desligados"
          texto="O dono liga o módulo Orçamentos em Mais, Módulos."
        />
      </Page>
    );

  const enviar = (q: (typeof data)[number]) => {
    const base = webBase();
    if (!base)
      return Alert.alert(
        'Link indisponível',
        'O endereço do sistema web ainda não foi configurado neste app.',
      );
    const msg = quoteWhatsAppMessage({
      companyName: active?.name ?? '',
      customerFirstName: q.customerName?.split(' ')[0] ?? null,
      number: q.number,
      totalCents: q.totalCents,
      url: quotePublicUrl(base, q.publicCode),
      validUntil: q.validUntil,
    });
    void Linking.openURL(whatsappShareLink(msg, q.customerPhone));
  };

  return (
    <>
      <PageLista
        titulo="Orçamentos"
        voltar
        cabecalho={
          escreve ? (
            <Botao
              titulo="Novo orçamento"
              icone={Plus}
              cheio
              onPress={() => router.push(rota('/orcamentos/form'))}
            />
          ) : undefined
        }
        data={data}
        keyExtractor={(q) => q.id}
        onRefresh={() => void refetch()}
        refreshing={isRefetching}
        vazio={
          isLoading ? (
            <ListaSkeleton />
          ) : isError ? (
            <ErroTela
              texto="Não deu para carregar os orçamentos."
              onTentar={() => void refetch()}
            />
          ) : (
            <Vazio
              icone={FileText}
              titulo="Nenhum orçamento"
              texto="Toque em Novo orçamento para montar o primeiro e enviar o link pelo WhatsApp."
            />
          )
        }
        renderItem={({ item: q }) => {
          const s = quoteEffectiveStatus(q.status, q.validUntil, hoje);
          const tom: TomSelo =
            s === 'approved' || s === 'paid'
              ? 'sucesso'
              : s === 'declined' || s === 'expired'
                ? 'erro'
                : 'neutro';
          return (
            <Deslizavel
              aEsquerda={{
                rotulo: 'WhatsApp',
                icone: MessageCircle,
                tom: 'sucesso',
                onAcao: () => enviar(q),
              }}
            >
              <Linha
                titulo={`#${q.number} · ${q.customerName ?? 'Sem cliente'}`}
                detalhe={`${formatBRL(q.totalCents)} · válido até ${formatDate(q.validUntil)}`}
                direita={<Selo texto={QUOTE_STATUS_LABEL[s]} tom={tom} />}
                onPress={() =>
                  s === 'draft' || s === 'sent' || s === 'expired'
                    ? router.push(rota(`/orcamentos/form?id=${q.id}`))
                    : setAberto(q)
                }
              />
            </Deslizavel>
          );
        }}
      />
      <Detalhe
        orcamento={aberto}
        aoFechar={() => setAberto(null)}
        podeVender={has('sales') && escreve}
        aoEnviar={enviar}
      />
    </>
  );
}

/** Orçamento decidido (aprovado, pago, recusado): itens, total e as ações "Virar venda" e "Enviar pelo WhatsApp" (F1). */
function Detalhe({
  orcamento: q,
  aoFechar,
  podeVender,
  aoEnviar,
}: {
  orcamento: Quote | null;
  aoFechar: () => void;
  podeVender: boolean;
  aoEnviar: (q: Quote) => void;
}) {
  const router = useRouter();
  const converter = useConvertQuote();
  const [metodo, setMetodo] = useState<PaymentMethod | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const hoje = isoDay();
  const s = q ? quoteEffectiveStatus(q.status, q.validUntil, hoje) : null;
  // Mesma regra da web: enviado ou aprovado, dentro da validade e ainda sem venda.
  const podeVirar =
    !!q &&
    podeVender &&
    (q.status === 'sent' || q.status === 'approved') &&
    s !== 'expired' &&
    !q.saleId;
  const metodos = PAYMENT_METHODS.filter((m) => m.value !== 'store_credit' || !!q?.customerId);

  const fechar = () => {
    setMetodo(null);
    setErro(null);
    aoFechar();
  };
  const virar = async () => {
    if (!q) return;
    if (!metodo) return setErro('Escolha como foi pago.');
    setErro(null);
    try {
      const r = await converter.mutateAsync({
        quoteId: q.id,
        payments: [
          {
            method: metodo,
            amountCents: q.totalCents,
            ...(metodo === 'store_credit' ? { dueDate: addDays(hoje, 30) } : {}),
          },
        ],
      });
      fechar();
      router.push(rota(`/vendas/${r.saleId}`));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para registrar a venda.');
    }
  };

  return (
    <Sheet
      aberta={!!q}
      aoFechar={fechar}
      titulo={q ? `Orçamento #${q.number}` : ''}
      descricao={
        q ? `${q.customerName ?? 'Sem cliente'} · ${s ? QUOTE_STATUS_LABEL[s] : ''}` : undefined
      }
      rodape={
        q ? (
          <View className="gap-2">
            {erro ? <Aviso tom="erro" texto={erro} /> : null}
            {podeVirar ? (
              <Botao
                titulo={`Virar venda de ${formatBRL(q.totalCents)}`}
                cheio
                tamanho="lg"
                carregando={converter.isPending}
                onPress={() => void virar()}
              />
            ) : null}
            {q.saleId ? (
              <Botao
                titulo="Ver a venda"
                variante="secundario"
                cheio
                onPress={() => (fechar(), router.push(rota(`/vendas/${q.saleId}`)))}
              />
            ) : null}
            <Botao
              titulo="Enviar pelo WhatsApp"
              variante="secundario"
              cheio
              onPress={() => aoEnviar(q)}
            />
          </View>
        ) : undefined
      }
    >
      {q ? (
        <View className="gap-3">
          {q.items.map((i, k) => (
            <View key={k} className="flex-row justify-between gap-3">
              <Texto v="corpo" style={{ flex: 1 }}>
                {formatQuantity(i.quantity)} × {i.description}
              </Texto>
              <Texto v="dado">{formatBRL(i.totalCents)}</Texto>
            </View>
          ))}
          {q.discountCents ? (
            <Texto v="legenda" cor="inkSoft">
              Desconto {formatBRL(q.discountCents)}
            </Texto>
          ) : null}
          <Texto v="h4">Total {formatBRL(q.totalCents)}</Texto>
          {podeVirar ? (
            <View className="gap-2">
              <Texto v="corpo" peso={500}>
                Como foi pago? O estoque baixa agora.
              </Texto>
              <View
                className="flex-row flex-wrap gap-2"
                accessibilityRole="radiogroup"
                accessibilityLabel="Forma de pagamento"
              >
                {metodos.map((m) => (
                  <Chip
                    key={m.value}
                    rotulo={m.label}
                    ativo={metodo === m.value}
                    onPress={() => (setMetodo(m.value), setErro(null))}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </Sheet>
  );
}
