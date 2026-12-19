import { SUPPLIER_CHANNELS, emptySupplier, mascararTelefone, supplierSchema, whatsappLink, type SupplierChannel, type SupplierLink, type SupplierValues } from '@evo/core';
import { useDeleteSupplier, usePermissions, useSaveSupplier, useSetSupplierActive, useSuppliers, useWritable, type Supplier } from '@evo/data';
import { useLocalSearchParams } from 'expo-router';
import { ChevronDown, ChevronUp, ExternalLink, MessageCircle, Pencil, Plus, RotateCcw, Share2, Trash2, Truck, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Linking, Pressable, Share, View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, Botao, BotaoIcone, Busca, Campo, Card, Confirmar, ErroTela, Icone, Interruptor, ListaSkeleton, MiniBotao, Seletor, Selo, Sheet, Texto, Vazio, avisar } from '@/ui/evo';

const semAcento = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
const canal = (id: SupplierChannel) => SUPPLIER_CHANNELS.find((c) => c.value === id)?.label ?? 'Outro';
const valores = (f: Supplier): SupplierValues => ({ name: f.name, phone: f.phone ? mascararTelefone(f.phone) : '', link: f.link ?? '', notes: f.notes ?? '' });

function compartilhar(titulo: string, texto: string) {
  void Share.share({ title: titulo, message: texto }).catch(() => avisar('Não deu para compartilhar', { tom: 'erro' }));
}

/** Fornecedores: contato, itens com o link de onde comprar, cadastro e edição. */
export default function Fornecedores() {
  const { novo, busca } = useLocalSearchParams<{ novo?: string; busca?: string }>();
  const { can, loading } = usePermissions();
  const escreve = useWritable();
  const { data = [], isLoading, isError, refetch, isRefetching } = useSuppliers();
  const [q, setQ] = useState(busca ?? '');
  const [aberto, setAberto] = useState<string | null>(null);
  // Inativos ficam fora até a pessoa pedir (F2); o cartão do inativo tem "Reativar".
  const [inativos, setInativos] = useState(false);
  const [ficha, setFicha] = useState<{ chave: number; aberta: boolean; item: Supplier | null }>({ chave: 0, aberta: novo === '1', item: null });
  const [itemDe, setItemDe] = useState<{ chave: number; aberta: boolean; f: Supplier | null }>({ chave: 0, aberta: false, f: null });
  const qtdInativos = data.filter((f) => !f.active).length;
  const temAtivo = data.some((f) => f.active);
  const lista = useMemo(() => {
    const t = semAcento(q.trim());
    return data.filter((f) => (inativos || f.active) && (!t || semAcento(`${f.name} ${f.links.map((l) => l.name).join(' ')}`).includes(t)));
  }, [data, q, inativos]);
  const abrirFicha = (item: Supplier | null) => setFicha((s) => ({ chave: s.chave + 1, aberta: true, item }));

  if (!loading && !can('see_costs'))
    return (
      <Page titulo="Fornecedores" voltar>
        <Vazio icone={Truck} titulo="Fornecedores mostram custo" texto="Só o dono, ou quem tem a permissão de ver custos, vê os fornecedores." />
      </Page>
    );

  return (
    <>
      <PageLista
        titulo="Fornecedores"
        voltar
        acoes={escreve ? <BotaoIcone rotulo="Novo fornecedor" icone={Plus} cor="lavClara" onPress={() => abrirFicha(null)} /> : undefined}
        sticky={
          <View className="gap-1">
            <Busca valor={q} onChange={setQ} dica="Buscar fornecedor ou item" />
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
            <Vazio
              icone={Truck}
              titulo={q ? 'Nada com essa busca' : 'Nenhum fornecedor ainda'}
              texto={q ? 'Confira o nome do fornecedor ou do item.' : 'Guarde o contato e o link de cada item para comprar de novo em um toque.'}
              acao={!q && escreve ? <Botao titulo="Novo fornecedor" variante="secundario" onPress={() => abrirFicha(null)} /> : undefined}
            />
          )
        }
        renderItem={({ item: f }) => (
          <CartaoFornecedor
            f={f}
            aberto={aberto === f.id || (!!q.trim() && aberto === null)}
            alternar={() => setAberto(aberto === f.id ? '' : f.id)}
            onEditar={() => abrirFicha(f)}
            onItem={() => setItemDe((s) => ({ chave: s.chave + 1, aberta: true, f }))}
          />
        )}
      />
      <FolhaFornecedor key={`f${ficha.chave}`} aberta={ficha.aberta} item={ficha.item} aoFechar={() => setFicha((s) => ({ ...s, aberta: false }))} aoSalvar={(id) => setAberto(id)} />
      <FolhaItem key={`i${itemDe.chave}`} aberta={itemDe.aberta} f={itemDe.f} aoFechar={() => setItemDe((s) => ({ ...s, aberta: false }))} />
    </>
  );
}

function CartaoFornecedor({ f, aberto, alternar, onEditar, onItem }: { f: Supplier; aberto: boolean; alternar: () => void; onEditar: () => void; onItem: () => void }) {
  const reativar = useSetSupplierActive();
  const salvar = useSaveSupplier();
  const escreve = useWritable();
  const wa = whatsappLink(f.phone, 'Olá!');
  const tirarItem = (i: number) => {
    const fora = f.links[i];
    const gravar = (links: SupplierLink[], aviso: string) =>
      salvar.mutate({ id: f.id, values: valores(f), links }, { onSuccess: () => avisar(aviso), onError: (e) => avisar('Não deu para salvar', { detalhe: textoErro(e), tom: 'erro' }) });
    if (fora) gravar(f.links.filter((_, j) => j !== i), `${fora.name} removido`);
  };
  return (
    <Card className="p-0">
      <Pressable accessibilityRole="button" accessibilityLabel={f.name} accessibilityState={{ expanded: aberto }} onPress={alternar} className="min-h-[72px] flex-row items-center gap-3 rounded-card px-4 py-3 active:bg-lav-clara">
        <View className="h-11 w-11 items-center justify-center rounded-[14px] bg-lav-clara">
          <Icone icone={Truck} tamanho={20} cor="indigo" />
        </View>
        <View className="min-w-0 flex-1">
          <Texto v="corpo" peso={500} numberOfLines={1}>
            {f.name}
          </Texto>
          <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
            {f.links.length} {f.links.length === 1 ? 'item' : 'itens'}
            {f.phone ? ` · ${mascararTelefone(f.phone)}` : ''}
          </Texto>
        </View>
        {!f.active ? <Selo texto="Inativo" tom="neutro" /> : null}
        <Icone icone={aberto ? ChevronUp : ChevronDown} tamanho={20} cor="inkSoft" />
      </Pressable>
      {aberto ? (
        <View className="mx-4 border-t border-line-light pb-4">
          {f.notes ? (
            <Texto v="legenda" cor="inkSoft" className="pt-3">
              {f.notes}
            </Texto>
          ) : null}
          {f.links.map((l, i) => (
            <View key={`${l.name}-${i}`} className="flex-row items-center border-b border-line-light py-2">
              <View className="min-w-0 flex-1 gap-0.5">
                <Texto v="corpo" numberOfLines={1}>
                  {l.name}
                </Texto>
                <Selo texto={canal(l.channel)} />
              </View>
              {l.url ? (
                <>
                  <BotaoIcone rotulo={`Abrir link de ${l.name}`} icone={ExternalLink} onPress={() => void Linking.openURL(l.url)} />
                  <BotaoIcone rotulo={`Compartilhar link de ${l.name}`} icone={Share2} onPress={() => compartilhar(l.name, `${l.name}: ${l.url}`)} />
                </>
              ) : null}
              {escreve ? <BotaoIcone rotulo={`Remover ${l.name}`} icone={X} cor="inkSoft" desabilitado={salvar.isPending} onPress={() => tirarItem(i)} /> : null}
            </View>
          ))}
          <View className="mt-3 flex-row flex-wrap gap-2">
            {!f.active && escreve ? <MiniBotao titulo="Reativar" tom="cheio" icone={RotateCcw} carregando={reativar.isPending} onPress={() => reativar.mutate({ id: f.id, active: true })} /> : null}
            {escreve ? <MiniBotao titulo="Item" icone={Plus} rotulo={`Novo item de ${f.name}`} onPress={onItem} /> : null}
            {wa ? <MiniBotao titulo="WhatsApp" icone={MessageCircle} onPress={() => void Linking.openURL(wa)} /> : null}
            {f.link ? <MiniBotao titulo="Site" icone={ExternalLink} onPress={() => void Linking.openURL(f.link!)} /> : null}
            <MiniBotao titulo="Compartilhar" icone={Share2} rotulo={`Compartilhar contato de ${f.name}`} onPress={() => compartilhar(f.name, [f.name, f.phone ? mascararTelefone(f.phone) : '', f.link ?? ''].filter(Boolean).join('\n'))} />
            {escreve ? <MiniBotao titulo="Editar" icone={Pencil} rotulo={`Editar ${f.name}`} onPress={onEditar} /> : null}
          </View>
        </View>
      ) : null}
    </Card>
  );
}

function FolhaFornecedor({ aberta, item, aoFechar, aoSalvar }: { aberta: boolean; item: Supplier | null; aoFechar: () => void; aoSalvar: (id: string) => void }) {
  const salvar = useSaveSupplier();
  const excluir = useDeleteSupplier();
  const inativar = useSetSupplierActive();
  const [v, setV] = useState<SupplierValues>(item ? valores(item) : emptySupplier);
  const [erros, setErros] = useState<Partial<Record<keyof SupplierValues, string>>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [tirando, setTirando] = useState<'excluir' | 'inativar' | null>(null);

  const enviar = async () => {
    const r = supplierSchema.safeParse(v);
    if (!r.success) {
      const e: typeof erros = {};
      for (const i of r.error.issues) e[i.path[0] as keyof SupplierValues] ??= i.message;
      return setErros(e);
    }
    setErros({});
    setErro(null);
    try {
      const f = await salvar.mutateAsync({ ...(item ? { id: item.id } : {}), values: v, links: item?.links ?? [] });
      avisar(item ? 'Fornecedor atualizado' : 'Fornecedor cadastrado', { detalhe: f.name });
      aoSalvar(f.id);
      aoFechar();
    } catch (e) {
      setErro(textoErro(e));
    }
  };
  const tirar = async () => {
    if (!item) return;
    setErro(null);
    try {
      if (tirando === 'inativar') await inativar.mutateAsync({ id: item.id, active: false });
      else await excluir.mutateAsync(item.id);
      avisar(tirando === 'inativar' ? 'Fornecedor inativado' : 'Fornecedor excluído', { detalhe: item.name });
      setTirando(null);
      aoFechar();
    } catch (e) {
      const msg = textoErro(e);
      // Com compra registrada o banco não apaga: oferece inativar.
      if (/inativ/i.test(msg)) setTirando('inativar');
      else setErro(msg);
    }
  };

  return (
    <>
      <Sheet aberta={aberta && !tirando} aoFechar={aoFechar} titulo={item ? 'Editar fornecedor' : 'Novo fornecedor'} descricao="Depois adicione os itens e o link de cada um." rodape={<Botao titulo="Salvar fornecedor" tamanho="lg" cheio carregando={salvar.isPending} onPress={() => void enviar()} />}>
        <View className="gap-4 pb-2">
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          <Campo rotulo="Nome" value={v.name} onChangeText={(t) => setV({ ...v, name: t })} erro={erros.name} maxLength={120} />
          <Campo rotulo="Telefone / WhatsApp" keyboardType="phone-pad" value={v.phone} onChangeText={(t) => setV({ ...v, phone: mascararTelefone(t) })} erro={erros.phone} />
          <Campo rotulo="Site ou loja" keyboardType="url" autoCapitalize="none" placeholder="https://" value={v.link} onChangeText={(t) => setV({ ...v, link: t.trim() })} erro={erros.link} />
          <Campo rotulo="Observações" multiline value={v.notes} onChangeText={(t) => setV({ ...v, notes: t })} erro={erros.notes} />
          {item?.active ? <Botao titulo="Excluir fornecedor" icone={Trash2} variante="fantasma" cheio onPress={() => setTirando('excluir')} /> : null}
        </View>
      </Sheet>
      <Confirmar
        aberta={!!tirando}
        aoFechar={() => setTirando(null)}
        titulo={`${tirando === 'inativar' ? 'Inativar' : 'Excluir'} ${item?.name ?? ''}?`}
        texto={tirando === 'inativar' ? 'Este fornecedor já tem compras, então não pode ser apagado. Inativar tira ele da lista e mantém o histórico.' : 'O cadastro e os links dos itens são apagados de vez.'}
        rotuloConfirmar={tirando === 'inativar' ? 'Inativar' : 'Excluir'}
        onConfirmar={() => void tirar()}
        carregando={excluir.isPending || inativar.isPending}>
        {erro ? <Aviso tom="erro" texto={erro} /> : null}
      </Confirmar>
    </>
  );
}

function FolhaItem({ aberta, f, aoFechar }: { aberta: boolean; f: Supplier | null; aoFechar: () => void }) {
  const salvar = useSaveSupplier();
  const [nome, setNome] = useState('');
  const [onde, setOnde] = useState<SupplierChannel>('mercado-livre');
  const [url, setUrl] = useState('');
  const [erros, setErros] = useState<{ nome?: string; url?: string; geral?: string }>({});
  const enviar = async () => {
    const e: typeof erros = {};
    if (nome.trim().length < 2) e.nome = 'Digite o nome do item';
    if (url && !/^https?:\/\//i.test(url)) e.url = 'O link começa com https://';
    setErros(e);
    if (Object.keys(e).length || !f) return;
    try {
      await salvar.mutateAsync({ id: f.id, values: valores(f), links: [...f.links, { name: nome.trim(), channel: onde, url }] });
      avisar('Item adicionado', { detalhe: `${nome.trim()} · ${f.name}` });
      aoFechar();
    } catch (err) {
      setErros({ geral: textoErro(err) });
    }
  };
  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} titulo="Novo item" descricao={f?.name} rodape={<Botao titulo="Salvar item" tamanho="lg" cheio carregando={salvar.isPending} onPress={() => void enviar()} />}>
      <View className="gap-4 pb-2">
        {erros.geral ? <Aviso tom="erro" texto={erros.geral} /> : null}
        <Campo rotulo="Item" placeholder="Ex.: Fita adesiva 45mm" value={nome} onChangeText={setNome} erro={erros.nome} maxLength={120} />
        <Seletor rotulo="Onde compra" valor={onde} onChange={(v) => setOnde(v as SupplierChannel)} opcoes={SUPPLIER_CHANNELS.map((c) => ({ id: c.value, rotulo: c.label }))} />
        <Campo rotulo="Link do item" keyboardType="url" autoCapitalize="none" placeholder="https://" value={url} onChangeText={(t) => setUrl(t.trim())} erro={erros.url} />
      </View>
    </Sheet>
  );
}
