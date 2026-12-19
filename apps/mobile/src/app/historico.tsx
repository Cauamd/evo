import { HISTORY_ENTITIES, HISTORY_RETENTION_OPTIONS, canRevertChange, dailyBackupDate, formatDateTime, historyEntityLabel, historyValueText, type HistoryEntity, type HistoryEntry, type HistoryRetention } from '@evo/core';
import { useDailyBackupLink, useDailyBackups, useFeature, useHistoryEntries, useHistoryRetention, usePermissions, useRevertChange, useSetHistoryRetention } from '@evo/data';
import { DownloadCloud, History, RotateCcw } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { SemAcesso, TelaBloqueada } from '@/ui/casca/Liberar';
import { PageLista } from '@/ui/casca/PageLista';
import { Card, Chips, Confirmar, ErroTela, ListaSkeleton, MiniBotao, Seletor, Selo, Texto, TituloSecao, Vazio, avisar } from '@/ui/evo';

type Filtro = HistoryEntity | 'todos';
const tamanho = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Backup e histórico (F4 T11): cópias diárias para baixar e quem mudou o quê, com "voltar" por campo. */
export default function Historico() {
  const permitido = useFeature('backup-diario');
  const { isOwner } = usePermissions();
  if (!isOwner) return <SemAcesso titulo="Backup e histórico" />;
  if (!permitido) return <TelaBloqueada titulo="Backup e histórico" recurso="backup-diario" />;
  return <Conteudo />;
}

function Conteudo() {
  const [f, setF] = useState<Filtro>('todos');
  const q = useHistoryEntries(f === 'todos' ? null : f);
  const voltar = useRevertChange();
  const [pedido, setPedido] = useState<{ e: HistoryEntry; campo?: string } | null>(null);
  const campo = pedido?.campo ? pedido.e.changes.find((c) => c.field === pedido.campo) : undefined;

  const confirmar = async () => {
    if (!pedido) return;
    const unico = pedido.e.changes.length === 1 ? pedido.e.changes[0]?.field : undefined;
    const alvo = pedido.campo ?? unico;
    try {
      await voltar.mutateAsync({ id: pedido.e.id, ...(alvo ? { field: alvo } : {}) });
      avisar('Voltou para como era antes', { detalhe: pedido.e.title });
    } catch (e) {
      avisar('Não deu para voltar', { detalhe: textoErro(e), tom: 'erro' });
    } finally {
      setPedido(null);
    }
  };

  return (
    <>
      <PageLista
        titulo="Backup e histórico"
        voltar
        cabecalho={
          <View className="pb-3">
            <CopiasDiarias />
            <TituloSecao>Histórico de alterações</TituloSecao>
            <View className="gap-3">
              <Prazo />
              <Chips<Filtro> valor={f} onChange={setF} rotulo="Filtrar histórico" quebrar opcoes={[{ id: 'todos', rotulo: 'Tudo' }, ...HISTORY_ENTITIES.map((e) => ({ id: e.id, rotulo: e.label }))]} />
            </View>
          </View>
        }
        data={q.data ?? []}
        keyExtractor={(e: HistoryEntry) => String(e.id)}
        onRefresh={() => void q.refetch()}
        refreshing={q.isRefetching}
        vazio={
          q.isLoading ? (
            <ListaSkeleton />
          ) : q.isError ? (
            <ErroTela texto="Não deu para carregar o histórico." onTentar={() => void q.refetch()} />
          ) : (
            <Vazio icone={History} titulo="Nada alterado ainda" texto="Quando alguém mudar um produto, preço, estoque, cliente ou venda, aparece aqui." />
          )
        }
        renderItem={({ item: e }: { item: HistoryEntry }) => (
          <Card className="mb-2 gap-1.5" style={e.revertedAt ? { opacity: 0.6 } : undefined}>
            <View className="flex-row items-center gap-2">
              <Selo texto={historyEntityLabel(e.entity)} tom="indigo" />
              <Texto v="corpo" peso={600} style={{ flex: 1 }} numberOfLines={1}>
                {e.title}
              </Texto>
            </View>
            <Texto v="legenda" cor="inkSoft">
              {e.userName} · {formatDateTime(e.createdAt)}
            </Texto>
            {e.changes.map((c) => {
              const voltou = e.revertedFields.includes(c.field);
              return (
                <View key={c.field} className="flex-row flex-wrap items-center gap-x-2">
                  <Texto v="legenda">
                    {c.label}:{' '}
                    {e.table === 'stock_movements' ? null : (
                      <>
                        <Texto v="legenda" cor="erroInk" style={{ textDecorationLine: 'line-through' }}>
                          {historyValueText(c.field, c.before, c.beforeText)}
                        </Texto>
                        {' → '}
                      </>
                    )}
                    <Texto v="legenda" cor="sucessoInk">
                      {historyValueText(c.field, c.after, c.afterText)}
                    </Texto>
                    {voltou ? ' (voltou)' : ''}
                  </Texto>
                  {!voltou && e.changes.length > 1 && canRevertChange(e, c.field) ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={`Voltar ${c.label}`} hitSlop={8} onPress={() => setPedido({ e, campo: c.field })} className="min-h-11 justify-center">
                      <Texto v="legenda" cor="indigo" peso={500} style={{ textDecorationLine: 'underline' }}>
                        Voltar este campo
                      </Texto>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
            {e.revertedAt ? (
              <Texto v="legenda" cor="inkSoft">
                Desfeito em {formatDateTime(e.revertedAt)}.
              </Texto>
            ) : canRevertChange(e) ? (
              <View className="mt-1 items-start">
                <MiniBotao titulo={e.changes.length > 1 ? 'Voltar tudo' : 'Voltar este campo'} icone={RotateCcw} onPress={() => setPedido({ e })} />
              </View>
            ) : null}
          </Card>
        )}
      />
      <Confirmar
        aberta={!!pedido}
        aoFechar={() => setPedido(null)}
        titulo={campo ? `Voltar “${campo.label}”?` : 'Voltar esta alteração?'}
        texto={
          !pedido
            ? ''
            : campo
              ? `${pedido.e.title}: ${campo.label} volta a ser ${historyValueText(campo.field, campo.before, campo.beforeText)}. A volta também fica no histórico.`
              : `${pedido.e.title} volta a ser como era antes de ${formatDateTime(pedido.e.createdAt)}. A volta também fica no histórico.`
        }
        rotuloConfirmar="Voltar"
        carregando={voltar.isPending}
        onConfirmar={() => void confirmar()}
      />
    </>
  );
}

function CopiasDiarias() {
  const copias = useDailyBackups();
  const link = useDailyBackupLink();
  const baixar = async (path: string) => {
    try {
      await Linking.openURL(await link.mutateAsync(path));
    } catch (e) {
      avisar('Não deu para baixar', { detalhe: textoErro(e), tom: 'erro' });
    }
  };
  return (
    <Card className="gap-2">
      <View className="flex-row items-center justify-between gap-2">
        <Texto v="h4">Cópia diária</Texto>
        {copias.data?.length ? <Selo texto="Protegido" tom="sucesso" /> : null}
      </View>
      <Texto v="legenda" cor="inkSoft">
        Todo dia de madrugada o Evo guarda uma cópia da empresa num espaço privado. Ficam as 7 últimas. Só o dono baixa.
      </Texto>
      {copias.isLoading ? (
        <Texto v="legenda" cor="inkSoft">
          Carregando…
        </Texto>
      ) : copias.isError ? (
        <ErroTela texto="Não deu para ver as cópias diárias." onTentar={() => void copias.refetch()} />
      ) : !copias.data?.length ? (
        <Texto v="corpo" style={{ fontSize: 15 }}>
          Nenhuma cópia ainda. A primeira sai na próxima madrugada.
        </Texto>
      ) : (
        copias.data.map((c) => (
          <View key={c.path} className="min-h-12 flex-row items-center gap-3 border-t border-line-light pt-2">
            <Texto v="dado" style={{ flex: 1, fontSize: 14 }}>
              {dailyBackupDate(c.name) ?? c.name}
              {c.size ? ` · ${tamanho(c.size)}` : ''}
            </Texto>
            <MiniBotao titulo="Baixar" icone={DownloadCloud} carregando={link.isPending && link.variables === c.path} onPress={() => void baixar(c.path)} />
          </View>
        ))
      )}
      <Texto v="legenda" cor="inkSoft">
        Para um arquivo protegido com a sua senha, use o Evo no computador, em Configurações, Segurança.
      </Texto>
    </Card>
  );
}

function Prazo() {
  const prazo = useHistoryRetention();
  const salvar = useSetHistoryRetention();
  return (
    <Seletor
      rotulo="Guardar o histórico por"
      valor={String(prazo.data ?? 90)}
      opcoes={HISTORY_RETENTION_OPTIONS.map((d) => ({ id: String(d), rotulo: `${d} dias` }))}
      onChange={(d) =>
        salvar.mutate(Number(d) as HistoryRetention, {
          onSuccess: () => avisar('Prazo do histórico salvo'),
          onError: (e) => avisar('Não deu para salvar', { detalhe: textoErro(e), tom: 'erro' }),
        })
      }
    />
  );
}
