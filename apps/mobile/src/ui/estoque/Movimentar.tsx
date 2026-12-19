import { adjustStockSchema, fimDeFrase, formatQuantity, movementLabel, parseQuantity, quantityUnitError, unitAllowsFraction, formatDateTime, type AdjustStockValues } from '@evo/core';
import { useAdjustStock, useStockMovements, type Product } from '@evo/data';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { concluido } from '@/lib/haptica';
import { avisar, Aviso, Botao, Campo, ErroTela, ListaSkeleton, Seletor, Selo, Sheet, Texto, type TomSelo } from '@/ui/evo';

export type TipoMovimento = 'entry' | 'out' | 'loss' | 'count';

const TIPOS: { id: TipoMovimento; rotulo: string; dica: string; feito: string }[] = [
  { id: 'entry', rotulo: 'Entrada', dica: 'Chegou mercadoria', feito: 'Entrada registrada' },
  { id: 'out', rotulo: 'Saída', dica: 'Saiu sem ser venda', feito: 'Saída registrada' },
  { id: 'loss', rotulo: 'Perda', dica: 'Quebrou, venceu, sumiu', feito: 'Perda registrada' },
  { id: 'count', rotulo: 'Ajuste', dica: 'Corrigir o saldo', feito: 'Ajuste registrado' },
];

/** Estado que abre a folha: a `chave` nova remonta o formulário limpo. */
export interface AlvoMovimento {
  chave: number;
  aberta: boolean;
  produtoId?: string;
  tipo?: TipoMovimento;
}

/** Movimentação manual. Entrada grava direto; o resto mexe no saldo sem volta e pede confirmação. */
export function FolhaMovimentar({ aberta, aoFechar, produtos, produtoId, tipo: tipoInicial = 'entry' }: { aberta: boolean; aoFechar: () => void; produtos: Product[]; produtoId?: string; tipo?: TipoMovimento }) {
  const ajustar = useAdjustStock();
  const [pid, setPid] = useState(produtoId ?? '');
  const [tipo, setTipo] = useState<TipoMovimento>(tipoInicial);
  const [qtd, setQtd] = useState('');
  const [nota, setNota] = useState('');
  const [erro, setErro] = useState('');
  const [confirmando, setConfirmando] = useState<AdjustStockValues | null>(null);
  const p = produtos.find((x) => x.id === pid) ?? produtos[0];
  const n = qtd.trim() ? parseQuantity(qtd) : null;
  const depois = p && n !== null && n >= 0 ? (tipo === 'count' ? n : tipo === 'entry' ? p.stock + n : p.stock - n) : null;

  const enviar = (valores: AdjustStockValues) => {
    if (!p) return;
    ajustar.mutate(
      { productId: p.id, values: valores },
      {
        onSuccess: (saldo) => {
          concluido();
          avisar(TIPOS.find((t) => t.id === tipo)?.feito ?? 'Movimentação registrada', { detalhe: `${p.name}: saldo agora ${formatQuantity(saldo, p.unit)}` });
          aoFechar();
        },
        onError: (e) => {
          setConfirmando(null);
          setErro(textoErro(e));
        },
      },
    );
  };
  const salvar = () => {
    if (!p) return;
    if (n === null || depois === null) return setErro('Diga a quantidade.');
    setErro('');
    const unidade = quantityUnitError(n, p.unit);
    if (unidade) return setErro(unidade);
    // Arredonda em 3 casas, como o banco (numeric 14,3).
    const delta = Math.round((depois - p.stock) * 1000) / 1000;
    if (delta === 0) return setErro(tipo === 'count' ? 'O saldo já é esse. Nada para ajustar.' : 'A quantidade não pode ser zero.');
    const valores: AdjustStockValues =
      tipo === 'entry'
        ? { mode: 'entry', quantity: delta, note: nota }
        : { mode: 'adjustment', quantity: delta, reason: tipo === 'loss' ? 'loss' : tipo === 'count' ? 'count' : 'other', note: nota.trim() || (tipo === 'out' ? 'Saída sem venda' : '') };
    const confere = adjustStockSchema.safeParse(valores);
    if (!confere.success) return setErro(confere.error.issues[0]?.message ?? 'Confira os dados.');
    if (valores.mode === 'adjustment') setConfirmando(valores);
    else enviar(valores);
  };

  if (confirmando && p)
    return (
      <Sheet
        aberta={aberta}
        aoFechar={aoFechar}
        titulo="Confirmar movimentação?"
        rodape={
          <View className="gap-2">
            <Botao titulo="Confirmar" variante="perigo" tamanho="lg" cheio carregando={ajustar.isPending} onPress={() => enviar(confirmando)} />
            <Botao titulo="Voltar" variante="fantasma" cheio desabilitado={ajustar.isPending} onPress={() => setConfirmando(null)} />
          </View>
        }>
        <Texto v="corpo">
          O saldo de {p.name} vai de {formatQuantity(p.stock, p.unit)} para {fimDeFrase(formatQuantity(p.stock + confirmando.quantity, p.unit))} Fica no histórico e não pode ser desfeito, só corrigido com outra movimentação.
        </Texto>
      </Sheet>
    );
  return (
    <Sheet
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Movimentar estoque"
      descricao="Entradas, saídas, perdas e ajustes ficam no histórico com motivo e data."
      rodape={<Botao titulo="Salvar movimentação" tamanho="lg" cheio carregando={ajustar.isPending} desabilitado={!p || !qtd.trim()} onPress={salvar} />}>
      <View className="gap-4">
        <Seletor rotulo="Produto" valor={p?.id ?? ''} onChange={setPid} opcoes={produtos.map((x) => ({ id: x.id, rotulo: x.name, detalhe: formatQuantity(x.stock, x.unit) }))} />
        <View className="gap-1.5">
          <Texto v="corpo" peso={500} style={{ fontSize: 14 }}>
            Tipo
          </Texto>
          <View accessibilityRole="radiogroup" accessibilityLabel="Tipo" className="flex-row flex-wrap gap-2">
            {TIPOS.map((t) => {
              const ativo = tipo === t.id;
              return (
                <Pressable
                  key={t.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: ativo }}
                  accessibilityLabel={`${t.rotulo}: ${t.dica}`}
                  onPress={() => (setTipo(t.id), setErro(''))}
                  style={{ flexBasis: '47%', flexGrow: 1 }}
                  className={`min-h-14 justify-center rounded-[12px] border px-3 py-2 ${ativo ? 'border-indigo bg-indigo' : 'border-line-light bg-white'}`}>
                  <Texto v="corpo" peso={500} cor={ativo ? 'lavClara' : 'ink'} style={{ fontSize: 15 }}>
                    {t.rotulo}
                  </Texto>
                  <Texto v="legenda" cor={ativo ? 'lavSuave' : 'inkSoft'} style={{ fontSize: 12 }}>
                    {t.dica}
                  </Texto>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Campo
          rotulo={tipo === 'count' ? 'Saldo contado' : 'Quantidade'}
          mono
          keyboardType={p && unitAllowsFraction(p.unit) ? 'decimal-pad' : 'number-pad'}
          value={qtd}
          onChangeText={(t) => (setQtd(t), setErro(''))}
          dica={p ? (depois !== null ? `Saldo depois: ${formatQuantity(depois, p.unit)}` : `Saldo atual: ${formatQuantity(p.stock, p.unit)}`) : undefined}
        />
        <Campo rotulo="Motivo (opcional)" maxLength={300} placeholder={tipo === 'loss' ? 'Ex.: caixa amassada' : 'Ex.: reposição do fornecedor'} value={nota} onChangeText={setNota} />
        {erro ? <Aviso tom="erro" texto={erro} /> : null}
      </View>
    </Sheet>
  );
}

const TOM: Record<string, TomSelo> = { initial: 'sucesso', entry: 'sucesso', purchase: 'sucesso', sale: 'indigo', reversal: 'info', adjustment: 'aviso', count: 'aviso' };
export const tomDoMovimento = (tipo: string, motivo: string | null): TomSelo => (tipo === 'adjustment' && (motivo === 'loss' || motivo === 'breakage') ? 'erro' : (TOM[tipo] ?? 'neutro'));

export function Diferenca({ quantidade, unidade }: { quantidade: number; unidade: string }) {
  return (
    <Texto v="dado" cor={quantidade > 0 ? 'sucessoInk' : 'erroInk'} style={{ fontSize: 14 }}>
      {quantidade > 0 ? '+' : '−'}
      {formatQuantity(Math.abs(quantidade), unidade)}
    </Texto>
  );
}

/** Histórico do produto com o saldo depois de cada movimento. */
export function FolhaHistorico({ produto, aberta, aoFechar }: { produto: Product; aberta: boolean; aoFechar: () => void }) {
  const movs = useStockMovements(produto.id);
  // Do mais novo para o mais velho: o saldo de cada linha é o atual menos o que veio depois dela.
  const linhas = (movs.data ?? []).reduce<{ saldo: number; itens: { id: string; saldo: number }[] }>(
    (a, m) => ({ saldo: Math.round((a.saldo - m.quantity) * 1000) / 1000, itens: [...a.itens, { id: m.id, saldo: a.saldo }] }),
    { saldo: produto.stock, itens: [] },
  ).itens;
  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} titulo={produto.name} descricao={`Saldo: ${formatQuantity(produto.stock, produto.unit)} · mínimo ${formatQuantity(produto.minStock, produto.unit)}`}>
      {movs.isLoading ? (
        <ListaSkeleton />
      ) : movs.isError ? (
        <ErroTela texto="Não deu para carregar o histórico." onTentar={() => void movs.refetch()} />
      ) : !movs.data?.length ? (
        <Texto v="legenda" cor="inkSoft" style={{ textAlign: 'center', paddingVertical: 24 }}>
          Vendas, compras e ajustes deste produto vão aparecer aqui.
        </Texto>
      ) : (
        <View className="gap-2 pb-2">
          {movs.data.map((m, i) => (
            <View key={m.id} className="flex-row items-center gap-3 rounded-[14px] border border-line-light bg-white px-3 py-2.5">
              <View className="min-w-0 flex-1 gap-1">
                <Selo texto={movementLabel(m.kind, m.reason)} tom={tomDoMovimento(m.kind, m.reason)} />
                <Texto v="legenda" cor="inkSoft" numberOfLines={2}>
                  {formatDateTime(m.createdAt)}
                  {m.note ? ` · ${m.note}` : ''}
                </Texto>
              </View>
              <View className="items-end">
                <Diferenca quantidade={m.quantity} unidade={produto.unit} />
                <Texto v="legenda" cor="inkSoft">
                  saldo {formatQuantity(linhas[i]?.saldo ?? 0, produto.unit)}
                </Texto>
              </View>
            </View>
          ))}
        </View>
      )}
    </Sheet>
  );
}
