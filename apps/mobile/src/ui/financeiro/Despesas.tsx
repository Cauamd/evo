import { EXPENSE_CATEGORIES, EXPENSE_KIND_LABEL, RECURRENCE_LABEL, formatBRL, formatDate, isoDay, isoFromBR, mascararData, type ExpenseKind, type Recurrence } from '@evo/core';
import { useDeleteExpense, useSaveExpense, useUnits, type Expense } from '@evo/data';
import { Pencil, Receipt, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { concluido } from '@/lib/haptica';
import { avisar, Aviso, Botao, BotaoIcone, Campo, CampoMoeda, Card, Confirmar, Interruptor, Selo, Seletor, Sheet, Texto, Vazio } from '@/ui/evo';

const opcoes = <T extends string>(rotulos: Record<T, string>) => (Object.keys(rotulos) as T[]).map((id) => ({ id, rotulo: rotulos[id] }));

/** Cadastro e edição de despesa. Remonte com `key` a cada abertura. */
export function FichaDespesa({ aberta, aoFechar, despesa }: { aberta: boolean; aoFechar: () => void; despesa: Expense | null }) {
  const { data: unidades = [] } = useUnits();
  const salvar = useSaveExpense();
  const [descricao, setDescricao] = useState(despesa?.description ?? '');
  const [valor, setValor] = useState(despesa?.amountCents ?? 0);
  const [categoria, setCategoria] = useState<string>(despesa?.category ?? EXPENSE_CATEGORIES[0]);
  const [tipo, setTipo] = useState<ExpenseKind>(despesa?.kind ?? 'fixed');
  const [repete, setRepete] = useState<Recurrence>(despesa?.recurrence ?? 'monthly');
  const [data, setData] = useState(() => formatDate(despesa?.startsOn ?? isoDay()));
  const [ate, setAte] = useState(() => (despesa?.endsOn ? formatDate(despesa.endsOn) : ''));
  const [paga, setPaga] = useState(despesa?.paid ?? false);
  const [unidade, setUnidade] = useState(despesa?.unitId ?? '');
  const [erros, setErros] = useState<{ descricao?: string; valor?: string; data?: string; ate?: string; geral?: string }>({});
  // Categoria antiga, escrita à mão na web, continua aparecendo na lista.
  const categorias = [...new Set<string>([...EXPENSE_CATEGORIES, categoria])];

  const enviar = () => {
    const inicio = isoFromBR(data);
    const fim = repete !== 'none' && ate.trim() ? isoFromBR(ate) : null;
    const e: typeof erros = {};
    if (descricao.trim().length < 2) e.descricao = 'Descreva a despesa';
    if (valor <= 0) e.valor = 'Valor maior que zero';
    if (!inicio) e.data = 'Use a data como 25/12/2026';
    if (repete !== 'none' && ate.trim() && !fim) e.ate = 'Use a data como 25/12/2026';
    else if (inicio && fim && fim < inicio) e.ate = 'O fim precisa ser depois do início';
    setErros(e);
    if (Object.keys(e).length || !inicio) return;
    salvar.mutate(
      {
        ...(despesa ? { id: despesa.id } : {}),
        values: { description: descricao, category: categoria, kind: tipo, recurrence: repete, amountCents: valor, startsOn: inicio, endsOn: fim, unitId: unidade || null, paid: paga, active: despesa?.active ?? true },
      },
      {
        onSuccess: () => {
          concluido();
          avisar('Despesa salva');
          aoFechar();
        },
        onError: (x) => setErros({ geral: textoErro(x) }),
      },
    );
  };

  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} cheia titulo={despesa ? 'Editar despesa' : 'Nova despesa'} rodape={<Botao titulo="Salvar" tamanho="lg" cheio carregando={salvar.isPending} onPress={enviar} />}>
      <View className="gap-4">
        {erros.geral ? <Aviso tom="erro" texto={erros.geral} /> : null}
        <Campo rotulo="Descrição" placeholder="Aluguel da loja" maxLength={120} value={descricao} onChangeText={setDescricao} erro={erros.descricao} />
        <CampoMoeda rotulo="Valor" valor={valor} onChange={setValor} erro={erros.valor} />
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Seletor rotulo="Categoria" valor={categoria} onChange={setCategoria} opcoes={categorias.map((c) => ({ id: c, rotulo: c }))} />
          </View>
          <View className="flex-1">
            <Seletor rotulo="Tipo" valor={tipo} onChange={(v) => setTipo(v as ExpenseKind)} opcoes={opcoes(EXPENSE_KIND_LABEL)} />
          </View>
        </View>
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Seletor rotulo="Repete" valor={repete} onChange={(v) => setRepete(v as Recurrence)} opcoes={opcoes(RECURRENCE_LABEL)} />
          </View>
          <View className="flex-1">
            <Campo rotulo={repete === 'none' ? 'Data' : 'Data (1ª vez)'} mono keyboardType="number-pad" placeholder="25/12/2026" value={data} onChangeText={(t) => setData(mascararData(t))} erro={erros.data} />
          </View>
        </View>
        {repete === 'none' ? (
          <Interruptor rotulo="Já foi paga" valor={paga} onChange={setPaga} />
        ) : (
          <Campo rotulo="Até (opcional)" mono keyboardType="number-pad" placeholder="Sem data para acabar" value={ate} onChangeText={(t) => setAte(mascararData(t))} erro={erros.ate} />
        )}
        {unidades.length > 1 ? <Seletor rotulo="Unidade" valor={unidade} onChange={setUnidade} opcoes={[{ id: '', rotulo: 'Todas / geral' }, ...unidades.map((u) => ({ id: u.id, rotulo: u.name }))]} /> : null}
      </View>
    </Sheet>
  );
}

/** Aba Despesas. */
export function Despesas({ lista, aoEditar }: { lista: Expense[]; aoEditar: (d: Expense) => void }) {
  const excluir = useDeleteExpense();
  const [alvo, setAlvo] = useState<Expense | null>(null);
  if (!lista.length) return <Vazio icone={Receipt} titulo="Nenhuma despesa cadastrada" texto="Aluguel, luz e internet entram aqui e aparecem no DRE e no fluxo de caixa." />;
  return (
    <View className="gap-2">
      {lista.map((e) => (
        <Card key={e.id} className="flex-row items-center gap-1 p-3">
          <View className="min-w-0 flex-1">
            <Texto v="corpo" numberOfLines={1} style={{ fontSize: 15 }}>
              {e.description}
            </Texto>
            <Texto v="legenda" cor="inkSoft">
              {e.category} · {e.recurrence === 'none' ? formatDate(e.startsOn) : RECURRENCE_LABEL[e.recurrence].toLowerCase()}
              {e.endsOn ? ` até ${formatDate(e.endsOn)}` : ''}
            </Texto>
            <View className="mt-1 flex-row items-center gap-2">
              <Texto v="dado" style={{ fontSize: 15 }}>
                {formatBRL(e.amountCents)}
              </Texto>
              {e.recurrence === 'none' ? <Selo texto={e.paid ? 'Paga' : 'A pagar'} tom={e.paid ? 'sucesso' : 'aviso'} /> : null}
              {!e.active ? <Selo texto="Parada" /> : null}
            </View>
          </View>
          <BotaoIcone rotulo={`Editar ${e.description}`} icone={Pencil} onPress={() => aoEditar(e)} />
          <BotaoIcone rotulo={`Excluir ${e.description}`} icone={Trash2} cor="erroInk" onPress={() => setAlvo(e)} />
        </Card>
      ))}
      <Confirmar
        aberta={!!alvo}
        aoFechar={() => setAlvo(null)}
        titulo={`Excluir ${alvo?.description ?? ''}?`}
        texto="Ela sai do DRE e do fluxo de caixa, inclusive dos meses passados."
        rotuloConfirmar="Excluir"
        carregando={excluir.isPending}
        onConfirmar={() =>
          alvo &&
          excluir.mutate(alvo.id, {
            onSuccess: () => avisar('Despesa excluída'),
            onError: (x) => avisar('Não deu para excluir', { tom: 'erro', detalhe: textoErro(x) }),
            onSettled: () => setAlvo(null),
          })
        }
      />
    </View>
  );
}
