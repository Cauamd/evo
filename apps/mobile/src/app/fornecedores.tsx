import { whatsappLink, mascararTelefone } from '@evo/core';
import { usePermissions, useSetSupplierActive, useSuppliers, useWritable, type Supplier } from '@evo/data';
import { ChevronDown, ChevronUp, ExternalLink, MessageCircle, RotateCcw, Share2, Truck } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Linking, Pressable, Share, View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { Botao, Busca, Card, ErroTela, Icone, Interruptor, ListaSkeleton, Selo, Texto, Vazio } from '@/ui/evo';

/** Fornecedores (só consulta no app): cartões que abrem, com telefone, links de pedido e compartilhar. */
export default function Fornecedores() {
  const { can, loading } = usePermissions();
  const { data = [], isLoading, isError, refetch, isRefetching } = useSuppliers();
  const [q, setQ] = useState('');
  const [aberto, setAberto] = useState<string | null>(null);
  // Inativos ficam fora até a pessoa pedir (F2); o cartão do inativo tem "Reativar".
  const [inativos, setInativos] = useState(false);
  const qtdInativos = data.filter((f) => !f.active).length;
  const temAtivo = data.some((f) => f.active);
  const lista = useMemo(() => data.filter((f) => (inativos || f.active) && (!q || f.name.toLowerCase().includes(q.toLowerCase()))), [data, q, inativos]);

  if (!loading && !can('see_costs'))
    return (
      <Page titulo="Fornecedores" voltar>
        <Vazio icone={Truck} titulo="Fornecedores mostram custo" texto="Só o dono, ou quem tem a permissão de ver custos, vê os fornecedores." />
      </Page>
    );

  return (
    <PageLista
      titulo="Fornecedores"
      voltar
      sticky={
        <View className="gap-1">
          <Busca valor={q} onChange={setQ} dica="Buscar fornecedor" />
          {qtdInativos > 0 ? <Interruptor rotulo={`Mostrar inativos (${qtdInativos})`} valor={inativos} onChange={setInativos} /> : null}
        </View>
      }
      data={lista}
      keyExtractor={(f) => f.id}
      onRefresh={() => void refetch()}
      refreshing={isRefetching}
      vazio={
        isLoading ? (
          <ListaSkeleton />
        ) : isError ? (
          <ErroTela texto="Não deu para carregar os fornecedores." onTentar={() => void refetch()} />
        ) : !q && !temAtivo && qtdInativos > 0 && !inativos ? (
          // D18: só há inativos.
          <Vazio
            icone={Truck}
            titulo="Nenhum fornecedor ativo"
            texto={`${qtdInativos === 1 ? 'Há 1 inativo' : `Há ${qtdInativos} inativos`}.`}
            acao={<Botao titulo="Mostrar inativos" variante="secundario" onPress={() => setInativos(true)} />}
          />
        ) : (
          <Vazio icone={Truck} titulo={q ? 'Nenhum fornecedor encontrado' : 'Nenhum fornecedor ainda'} texto={q ? 'Confira o nome.' : 'Cadastre fornecedores na web ou ao registrar uma compra.'} />
        )
      }
      renderItem={({ item: f }) => <CartaoFornecedor f={f} aberto={aberto === f.id} alternar={() => setAberto(aberto === f.id ? null : f.id)} />}
    />
  );
}

function CartaoFornecedor({ f, aberto, alternar }: { f: Supplier; aberto: boolean; alternar: () => void }) {
  const reativar = useSetSupplierActive();
  const escreve = useWritable();
  const wa = whatsappLink(f.phone, 'Olá!');
  const links = f.links.length ? f.links : f.link ? [{ name: 'Link', channel: 'site' as const, url: f.link }] : [];
  const compartilhar = () => {
    const linhas = [f.name, f.phone ? mascararTelefone(f.phone) : '', ...links.map((l) => `${l.name}: ${l.url}`)].filter(Boolean);
    void Share.share({ message: linhas.join('\n') }).catch(() => undefined);
  };
  return (
    <Card className="gap-3 p-0">
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: aberto }} onPress={alternar} className="min-h-[64px] flex-row items-center gap-3 px-4 py-3">
        <View className="min-w-0 flex-1">
          <Texto v="corpo" peso={500} numberOfLines={1}>
            {f.name}
          </Texto>
          <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
            {f.phone ? mascararTelefone(f.phone) : 'Sem telefone'}
          </Texto>
        </View>
        {!f.active ? <Selo texto="Inativo" tom="neutro" /> : null}
        {links.length ? <Selo texto={`${links.length} ${links.length === 1 ? 'link' : 'links'}`} tom="neutro" /> : null}
        <Icone icone={aberto ? ChevronUp : ChevronDown} tamanho={20} cor="lavDeco" />
      </Pressable>
      {aberto ? (
        <View className="gap-3 px-4 pb-4">
          {f.notes ? (
            <Texto v="legenda" cor="inkSoft">
              {f.notes}
            </Texto>
          ) : null}
          {!f.active && escreve ? (
            <Botao titulo="Reativar fornecedor" icone={RotateCcw} cheio carregando={reativar.isPending} onPress={() => void reativar.mutateAsync({ id: f.id, active: true }).catch(() => undefined)} />
          ) : null}
          {wa ? <Botao titulo="WhatsApp" icone={MessageCircle} variante="secundario" cheio onPress={() => void Linking.openURL(wa)} /> : null}
          {links.map((l) => (
            <Botao key={l.url} titulo={l.name || 'Abrir link'} icone={ExternalLink} variante="fantasma" cheio onPress={() => void Linking.openURL(l.url)} />
          ))}
          <Botao titulo="Compartilhar contato" icone={Share2} variante="fantasma" cheio onPress={compartilhar} />
        </View>
      ) : null}
    </Card>
  );
}
