import { PRODUCT_KINDS } from '@evo/core';
import { useCategories, useDeleteCategory, usePermissions, useProducts, useRenameCategory, useWritable, type Category } from '@evo/data';
import { Check, Pencil, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { BotaoIcone, Campo, Confirmar, ErroTela, ListaSkeleton, Sheet, Texto, avisar } from '@/ui/evo';

/** Folha de categorias: renomear e apagar. Criar continua no cadastro do produto. */
export function FolhaCategorias({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const { data: categorias = [], isLoading, isError, refetch } = useCategories();
  const { data: produtos = [] } = useProducts();
  const { can, isOwner } = usePermissions();
  const escreve = useWritable();
  const renomear = useRenameCategory();
  const apagar = useDeleteCategory();
  const [editando, setEditando] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState('');
  const [tirar, setTirar] = useState<Category | null>(null);
  const edita = escreve && can('edit_products');
  const uso = (id: string) => produtos.filter((p) => p.categoryId === id).length;

  const salvar = async (c: Category) => {
    const nome = texto.trim();
    if (nome === c.name) return setEditando(null);
    if (nome.length < 2) return setErro('Use pelo menos 2 letras');
    try {
      await renomear.mutateAsync({ id: c.id, name: nome });
      setEditando(null);
      avisar('Nome atualizado', { detalhe: `${c.name} agora é ${nome}` });
    } catch (e) {
      setErro(textoErro(e));
    }
  };
  const confirmar = async () => {
    if (!tirar) return;
    try {
      await apagar.mutateAsync(tirar.id);
      avisar('Categoria apagada', { detalhe: tirar.name });
    } catch (e) {
      avisar('Não deu para apagar', { detalhe: textoErro(e), tom: 'erro' });
    } finally {
      setTirar(null);
    }
  };
  const emUso = tirar ? uso(tirar.id) : 0;

  return (
    <>
      <Sheet aberta={aberta} aoFechar={() => (setEditando(null), aoFechar())} titulo="Categorias" descricao="Crie no cadastro do produto. Aqui você renomeia ou apaga.">
        {isLoading ? (
          <ListaSkeleton />
        ) : isError ? (
          <ErroTela texto="Não deu para carregar as categorias." onTentar={() => void refetch()} />
        ) : categorias.length === 0 ? (
          <Texto v="legenda" cor="inkSoft" className="py-6 text-center">
            Nenhuma categoria ainda. Elas aparecem aqui quando você cadastra produtos.
          </Texto>
        ) : (
          <View className="rounded-card border border-line-light bg-white">
            {categorias.map((c, i) => (
              <View key={c.id} className={`min-h-14 flex-row items-center gap-1 py-2 pl-4 pr-2 ${i ? 'border-t border-line-light' : ''}`}>
                {editando === c.id ? (
                  <>
                    <View className="min-w-0 flex-1">
                      <Campo rotulo={`Novo nome para ${c.name}`} autoFocus returnKeyType="done" value={texto} onChangeText={(t) => (setTexto(t), setErro(''))} onSubmitEditing={() => void salvar(c)} erro={erro || undefined} />
                    </View>
                    <BotaoIcone rotulo="Salvar nome" icone={Check} onPress={() => void salvar(c)} desabilitado={renomear.isPending} />
                    <BotaoIcone rotulo="Cancelar" icone={X} onPress={() => setEditando(null)} />
                  </>
                ) : (
                  <>
                    <View className="min-w-0 flex-1">
                      <Texto v="corpo" numberOfLines={1} style={{ fontSize: 15 }}>
                        {c.name}
                      </Texto>
                      <Texto v="legenda" cor="inkSoft">
                        {PRODUCT_KINDS.find((k) => k.value === c.kind)?.plural} · {uso(c.id) ? `${uso(c.id)} em uso` : 'sem uso'}
                      </Texto>
                    </View>
                    {edita ? <BotaoIcone rotulo={`Renomear ${c.name}`} icone={Pencil} onPress={() => (setEditando(c.id), setTexto(c.name), setErro(''))} /> : null}
                    {edita && isOwner ? <BotaoIcone rotulo={`Apagar ${c.name}`} icone={Trash2} cor="erroInk" onPress={() => setTirar(c)} /> : null}
                  </>
                )}
              </View>
            ))}
          </View>
        )}
      </Sheet>
      <Confirmar
        aberta={!!tirar}
        aoFechar={() => setTirar(null)}
        titulo={`Apagar ${tirar?.name ?? ''}?`}
        texto={emUso ? `${emUso} ${emUso === 1 ? 'produto fica' : 'produtos ficam'} sem categoria.` : 'Nenhum produto usa esta categoria.'}
        rotuloConfirmar="Apagar"
        perigo
        carregando={apagar.isPending}
        onConfirmar={() => void confirmar()}
      />
    </>
  );
}
