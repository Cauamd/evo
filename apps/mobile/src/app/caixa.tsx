import { CASH_KIND_LABEL, cashSign, cashSummary, formatBRL } from '@evo/core';
import { useCashMove, useCashSessions, useCloseCash, useModules, useOpenCash } from '@evo/data';
import { useState } from 'react';
import { Alert, FlatList, Text, View } from 'react-native';

import { Botao, Aviso } from '@/ui/primitives';
import { CampoValor, Entrada, ErroCarregar, Item, Tela, Vazio } from '@/ui/kit';

/** Caixa do dia: abre com o troco, registra sangria e suprimento, fecha e confere. */
export default function Caixa() {
  const { modules } = useModules();
  const { data = [], isLoading, isError, refetch } = useCashSessions();
  const abrir = useOpenCash();
  const mover = useCashMove();
  const fechar = useCloseCash();
  const [valor, setValor] = useState(0);
  const [nota, setNota] = useState('');
  const [erro, setErro] = useState('');
  const sessao = data.find((s) => !s.closedAt);

  if (!modules.includes('cash')) return <Tela titulo="Caixa"><Vazio titulo="Caixa desligado" texto="O dono liga o módulo Caixa em Módulos." /></Tela>;

  const tentar = async (fn: () => Promise<unknown>) => {
    setErro('');
    try {
      await fn();
      setValor(0);
      setNota('');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para fazer isso agora.');
    }
  };

  const resumo = sessao ? cashSummary(sessao.openingCents, sessao.entries) : null;

  return (
    <Tela titulo="Caixa">
      {isLoading ? <Text className="py-10 text-center text-lav-suave">Carregando…</Text> : isError ? <ErroCarregar texto="Não deu para carregar o caixa." onTentar={() => void refetch()} /> : (
        <FlatList
          data={sessao ? [...sessao.entries].reverse() : []}
          keyExtractor={(e) => e.id}
          ListHeaderComponent={
            <View className="gap-3 px-4 pb-3">
              {sessao && resumo ? (
                <View className="rounded-dd bg-surface-1 p-3">
                  <Text className="text-[13px] text-lav-suave">Dinheiro esperado na gaveta</Text>
                  <Text className="text-[26px] font-bold text-lav-clara">{formatBRL(resumo.expectedCashCents)}</Text>
                  <Text className="text-[13px] text-lav-suave">Vendas {formatBRL(resumo.salesCents)} · Sangrias {formatBRL(resumo.withdrawalsCents)}</Text>
                </View>
              ) : (
                <Aviso tom="sucesso" texto="Caixa fechado. Informe o troco inicial para abrir." />
              )}
              <CampoValor rotulo={sessao ? 'Valor' : 'Troco inicial'} valor={valor} onChange={setValor} />
              {sessao ? <Entrada accessibilityLabel="Motivo" placeholder="Motivo (opcional)" value={nota} onChangeText={setNota} /> : null}
              {erro ? <Aviso tom="erro" texto={erro} /> : null}
              {sessao ? (
                <>
                  <Botao titulo="Sangria (retirar dinheiro)" variante="secundario" carregando={mover.isPending} onPress={() => void tentar(() => mover.mutateAsync({ kind: 'withdrawal', amountCents: valor, note: nota }))} />
                  <Botao titulo="Suprimento (colocar dinheiro)" variante="secundario" carregando={mover.isPending} onPress={() => void tentar(() => mover.mutateAsync({ kind: 'deposit', amountCents: valor, note: nota }))} />
                  <Botao titulo="Fechar caixa" carregando={fechar.isPending} onPress={() =>
                    Alert.alert('Fechar o caixa?', valor > 0 ? `Contagem informada: ${formatBRL(valor)}.` : 'Sem contagem informada.', [
                      { text: 'Cancelar', style: 'cancel' },
                      { text: 'Fechar', onPress: () => void tentar(async () => {
                        const r = await fechar.mutateAsync(valor > 0 ? valor : null);
                        Alert.alert('Caixa fechado', r.differenceCents == null ? `Esperado ${formatBRL(r.expectedCents)}.` : `Diferença: ${formatBRL(r.differenceCents)}.`);
                      }) },
                    ])} />
                </>
              ) : (
                <Botao titulo="Abrir caixa" carregando={abrir.isPending} onPress={() => void tentar(() => abrir.mutateAsync(valor))} />
              )}
            </View>
          }
          renderItem={({ item: e }) => <Item titulo={CASH_KIND_LABEL[e.kind]} detalhe={e.note ?? ''} direita={<Text className={`text-[15px] font-semibold ${cashSign(e.kind) > 0 ? 'text-sucesso' : 'text-erro'}`}>{cashSign(e.kind) > 0 ? '+' : '−'}{formatBRL(e.amountCents)}</Text>} />}
        />
      )}
    </Tela>
  );
}
