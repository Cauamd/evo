import { PLAN_LABEL, evoWhatsAppLink, formatDateTime, mascararTelefone } from '@evo/core';
import { useCompany, useFeature, usePermissions, usePlan, useProducts, useSite } from '@evo/data';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Check, MessageCircle } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { rota } from '@/lib/ir';
import { usePedidoSite } from '@/lib/pedido-site';
import { NIVEIS_SITE, ROTULO_SITE, SITE_NIVEIS, descontoSite, mensagemSite } from '@/lib/vitrine';
import { SemAcesso } from '@/ui/casca/Liberar';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Campo, Card, Chip, Icone, Nota, Selo, Skeleton, Texto, TituloSecao, avisar } from '@/ui/evo';
import { ModelosSite } from '@/ui/planos/ModelosSite';

const LIMITE_DESTAQUES = 8;

/** Meu site: tipo, modelo e dados do negócio viram uma mensagem para a Evo montar a página junto (ADR 0035). */
export default function MeuSite() {
  const router = useRouter();
  const plano = usePlan();
  const { active } = useCompany();
  const { isOwner } = usePermissions();
  const tinhaPagina = useFeature('landing-basica');
  const pagina = useSite();
  const { data: todos = [] } = useProducts();
  const { pronto, pedido: p, mudar } = usePedidoSite(active?.id ?? null);
  const [tentou, setTentou] = useState(false);
  const { aba } = useLocalSearchParams<{ aba?: string }>();

  // aviso de mensagem nova no site (`/site?aba=contatos`)
  if (aba) return <Redirect href={rota('/site/pagina')} />;

  if (!isOwner) return tinhaPagina ? <PaginaDaEquipe /> : <SemAcesso titulo="Meu site" />;
  if (!pronto)
    return (
      <Page titulo="Meu site" voltar>
        <Skeleton className="h-96 rounded-card" />
      </Page>
    );

  const empresa = active?.name ?? '';
  const nome = p.nome.trim() || empresa;
  const produtos = todos.filter((x) => x.active && x.kind !== 'supply');
  const temDesconto = NIVEIS_SITE.some((n) => descontoSite(plano, n) > 0);
  const falta = { nome: !nome, segmento: !p.segmento.trim(), whatsapp: p.whatsapp.replace(/\D/g, '').length < 10 };
  const enviar = () => {
    setTentou(true);
    if (Object.values(falta).some(Boolean)) return avisar('Preencha nome, o que você faz e o WhatsApp', { tom: 'erro' });
    const destaques = produtos.filter((x) => p.destaques.includes(x.id)).map((x) => x.name);
    void Linking.openURL(evoWhatsAppLink(mensagemSite(plano, PLAN_LABEL[plano], { ...p, nome }, destaques))).then(
      () => mudar({ pedidoEm: new Date().toISOString() }),
      () => avisar('Não deu para abrir o WhatsApp', { tom: 'erro' }),
    );
  };
  const alternarDestaque = (id: string) => mudar({ destaques: p.destaques.includes(id) ? p.destaques.filter((x) => x !== id) : [...p.destaques, id].slice(0, LIMITE_DESTAQUES) });

  return (
    <Page titulo="Meu site" voltar rodapeFixo={<Botao titulo="Montar com a Evo no WhatsApp" icone={MessageCircle} tamanho="lg" cheio onPress={enviar} />}>
      <View className="gap-3">
        <Nota
          texto={`${p.pedidoEm ? `Você chamou a Evo em ${formatDateTime(p.pedidoEm)}. ` : ''}Você envia as informações abaixo pelo WhatsApp e a gente monta a página junto com você. Fotos e logo você manda direto na conversa.${temDesconto ? '' : ' Nos planos Completo e Deluxe a página sai com desconto.'}`}
        />
        {tinhaPagina && pagina.data ? (
          <Aviso tom="info" texto="Você já tem uma página criada aqui. Ela continua no endereço de sempre e as mensagens seguem chegando.">
            <Botao titulo="Ver página e mensagens" variante="secundario" onPress={() => router.push(rota('/site/pagina'))} />
          </Aviso>
        ) : null}
      </View>

      <TituloSecao>1. Tipo de página</TituloSecao>
      <View accessibilityRole="radiogroup" accessibilityLabel="Tipo de página" className="gap-2">
        {NIVEIS_SITE.map((n) => {
          const on = p.nivel === n;
          const off = descontoSite(plano, n);
          return (
            <Pressable key={n} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${ROTULO_SITE[n]}: ${SITE_NIVEIS[n]}${off ? `. ${off}% de desconto no seu plano` : ''}`} onPress={() => mudar({ nivel: n })} className={`flex-row items-center gap-3 rounded-card border-2 bg-white p-3.5 active:opacity-80 ${on ? 'border-indigo' : 'border-line-light'}`}>
              <View className="min-w-0 flex-1">
                <View className="flex-row flex-wrap items-center gap-2">
                  <Texto v="corpo" peso={500} style={{ fontSize: 15 }}>
                    {ROTULO_SITE[n]}
                  </Texto>
                  {off ? <Selo texto={`${off}% off no seu plano`} tom="sucesso" /> : null}
                </View>
                <Texto v="legenda" cor="inkSoft">
                  {SITE_NIVEIS[n]}
                </Texto>
              </View>
              {on ? (
                <View className="h-6 w-6 items-center justify-center rounded-full bg-indigo">
                  <Icone icone={Check} tamanho={14} cor="lavClara" />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <TituloSecao>2. Modelo</TituloSecao>
      <ModelosSite valor={p.modelo} onChange={(modelo) => mudar({ modelo })} />

      <TituloSecao>3. Seu negócio</TituloSecao>
      <Card className="gap-4">
        <Campo rotulo="Nome do negócio" value={p.nome} placeholder={empresa} onChangeText={(t) => mudar({ nome: t })} erro={tentou && falta.nome ? 'Informe o nome.' : undefined} />
        <Campo rotulo="O que você faz ou vende" value={p.segmento} maxLength={120} placeholder="Ex.: embalagens para confeitaria" onChangeText={(t) => mudar({ segmento: t })} erro={tentou && falta.segmento ? 'Conte em poucas palavras.' : undefined} />
        <Campo rotulo="WhatsApp do botão" mono keyboardType="phone-pad" autoComplete="tel" value={p.whatsapp} onChangeText={(t) => mudar({ whatsapp: mascararTelefone(t) })} erro={tentou && falta.whatsapp ? 'Informe um WhatsApp com DDD.' : undefined} />
        <Campo rotulo="Slogan (opcional)" value={p.slogan} maxLength={80} onChangeText={(t) => mudar({ slogan: t })} />
        <Campo rotulo="Sobre (opcional)" value={p.sobre} maxLength={400} multiline onChangeText={(t) => mudar({ sobre: t })} />
        <Campo rotulo="Instagram (opcional)" value={p.instagram} placeholder="@seunegocio" autoCapitalize="none" onChangeText={(t) => mudar({ instagram: t })} />
        <Campo rotulo="Horário (opcional)" value={p.horario} placeholder="Ex.: seg a sex, 9h às 18h" onChangeText={(t) => mudar({ horario: t })} />
        <Campo rotulo="Endereço (opcional)" value={p.endereco} onChangeText={(t) => mudar({ endereco: t })} />
        {produtos.length ? (
          <View className="gap-2">
            <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
              Produtos em destaque (opcional, até {LIMITE_DESTAQUES})
            </Texto>
            <View className="flex-row flex-wrap gap-2">
              {produtos.slice(0, 40).map((x) => (
                <Chip key={x.id} rotulo={x.name} ativo={p.destaques.includes(x.id)} onPress={() => alternarDestaque(x.id)} />
              ))}
            </View>
          </View>
        ) : null}
        <Campo rotulo="Algo mais que a gente deve saber? (opcional)" value={p.observacoes} maxLength={400} multiline onChangeText={(t) => mudar({ observacoes: t })} />
      </Card>
    </Page>
  );
}

/** Funcionário não pede página nova, mas vê a que existe e os contatos. */
function PaginaDaEquipe() {
  const router = useRouter();
  return (
    <Page titulo="Meu site" voltar>
      <Aviso tom="info" texto="Quem pede a página é o dono. Você pode ver a página da empresa e responder as mensagens.">
        <Botao titulo="Ver página e mensagens" variante="secundario" onPress={() => router.push(rota('/site/pagina'))} />
      </Aviso>
    </Page>
  );
}
