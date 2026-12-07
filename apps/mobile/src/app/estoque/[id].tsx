import { ADJUSTMENT_REASONS, adjustStockSchema, formatDateTime, formatQuantity, movementLabel } from '@evo/core';
import { useAdjustStock, usePermissions, useProducts, useStockMovements } from '@evo/data';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Text, View } from 'react-native';

import { Aviso, Botao, Campo, Carregando } from '@/ui/primitives';
import { Chip, ErroCarregar, Tela } from '@/ui/kit';

type Modo = 'entry' | 'adjustment';
type Motivo = (typeof ADJUSTMENT_REASONS)[number]['value'];

export default function EstoqueItem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: produtos, isLoading } = useProducts();
  const p = produtos?.find((x) => x.id === id);
  const movs = useStockMovements(id ?? null);
  const { can } = usePermissions();
  const ajustar = useAdjustStock();
  const [modo, setModo] = useState<Modo | null>(null);
  const [sentido, setSentido] = useState<'menos' | 'mais'>('menos');
  const [qtd, setQtd] = useState('');
  const [motivo, setMotivo] = useState<Motivo>('loss');
  const [nota, setNota] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [msg, setMsg] = useState<{ tom: 'erro' | 'sucesso'; texto: string } | null>(null);

  if (isLoading) return <Carregando />;
  if (!p)
    return (
      <Tela titulo="Estoque">
        <ErroCarregar texto="Não achei esse item." onTentar={() => void movs.refetch()} />
      </Tela>
    );

  const n = Number(qtd.replace(',', '.'));
  const quantidade = modo === 'adjustment' && sentido === 'menos' ? -Math.abs(n) : Math.abs(n);
  const valores = { mode: modo ?? 'entry', quantity: Number.isFinite(n) ? quantidade : 0, reason: modo === 'adjustment' ? motivo : undefined, note: nota };

  const enviar = async () => {
    const v = adjustStockSchema.safeParse(valores);
    if (!v.success) return setMsg({ tom: 'erro', texto: v.error.issues[0]?.message ?? 'Confira os dados' });
    if (modo === 'adjustment' && !confirmar) return setConfirmar(true);
    try {
      const saldo = await ajustar.mutateAsync({ productId: p.id, values: valores });
      setMsg({ tom: 'sucesso', texto: `${modo === 'entry' ? 'Entrada registrada' : 'Ajuste registrado'}. Agora: ${formatQuantity(saldo, p.unit)}.` });
      setModo(null);
      setQtd('');
      setNota('');
      setConfirmar(false);
    } catch (e) {
      setMsg({ tom: 'erro', texto: e instanceof Error ? e.message : 'Não deu para registrar.' });
      setConfirmar(false);
    }
  };

  const cabecalho = (
    <View className="gap-4 px-4 pb-4">
      <View className="rounded-dd bg-surface-1 p-4">
        <Text className="text-[13px] text-lav-suave">Saldo</Text>
        <Text className={`text-[30px] font-bold ${p.stock <= 0 ? 'text-erro' : 'text-lav-clara'}`}>{formatQuantity(p.stock, p.unit)}</Text>
        <Text className="text-[13px] text-lav-suave">Avisa ao chegar a {formatQuantity(p.minStock, p.unit)}</Text>
      </View>
      {msg ? <Aviso tom={msg.tom} texto={msg.texto} /> : null}
      {can('adjust_stock') ? (
        modo ? (
          <View className="gap-3 rounded-dd border border-border-strong p-3">
            {confirmar ? (
              <>
                <Text className="text-[15px] text-lav-clara">
                  O saldo vai de {formatQuantity(p.stock, p.unit)} para {formatQuantity(p.stock + quantidade, p.unit)}. O ajuste fica no histórico e não pode ser desfeito, só corrigido com outro ajuste.
                </Text>
                <Botao titulo="Confirmar ajuste" onPress={() => void enviar()} carregando={ajustar.isPending} />
                <Botao titulo="Voltar" variante="secundario" onPress={() => setConfirmar(false)} />
              </>
            ) : (
              <>
                {modo === 'adjustment' ? (
                  <View className="flex-row gap-2">
                    <Chip texto="Tirar" ativo={sentido === 'menos'} onPress={() => setSentido('menos')} />
                    <Chip texto="Somar" ativo={sentido === 'mais'} onPress={() => setSentido('mais')} />
                  </View>
                ) : null}
                <Campo rotulo={modo === 'entry' ? 'Quantidade que chegou' : 'Quantidade'} keyboardType="decimal-pad" value={qtd} onChangeText={(t) => (setQtd(t), setMsg(null))} autoFocus />
                {modo === 'adjustment' ? (
                  <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Motivo">
                    {ADJUSTMENT_REASONS.map((r) => (
                      <Chip key={r.value} texto={r.label} ativo={motivo === r.value} onPress={() => setMotivo(r.value)} />
                    ))}
                  </View>
                ) : null}
                <Campo rotulo={modo === 'adjustment' && motivo === 'other' ? 'Observação' : 'Observação (opcional)'} value={nota} onChangeText={setNota} />
                <Botao titulo={modo === 'entry' ? 'Registrar entrada' : 'Continuar'} onPress={() => void enviar()} carregando={ajustar.isPending} />
                <Botao titulo="Cancelar" variante="secundario" onPress={() => setModo(null)} />
              </>
            )}
          </View>
        ) : (
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Botao titulo="Entrada" onPress={() => (setModo('entry'), setMsg(null))} />
            </View>
            <View className="flex-1">
              <Botao titulo="Ajustar" variante="secundario" onPress={() => (setModo('adjustment'), setMsg(null))} />
            </View>
          </View>
        )
      ) : null}
      <Text accessibilityRole="header" className="text-[13px] font-semibold uppercase tracking-wide text-lav-suave/70">
        Histórico
      </Text>
    </View>
  );

  return (
    <Tela titulo={p.name}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <FlatList
          data={movs.data ?? []}
          keyExtractor={(m) => m.id}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={cabecalho}
          ListEmptyComponent={
            movs.isError ? (
              <ErroCarregar texto="Não deu para carregar o histórico." onTentar={() => void movs.refetch()} />
            ) : (
              <Text className="px-4 text-[15px] text-lav-suave">{movs.isLoading ? 'Carregando…' : 'Nenhum movimento ainda.'}</Text>
            )
          }
          renderItem={({ item: m }) => (
            <View className="flex-row items-center gap-3 border-b border-border-strong/60 px-4 py-3">
              <View className="flex-1">
                <Text className="text-[15px] text-lav-clara">{movementLabel(m.kind, m.reason)}</Text>
                <Text className="text-[13px] text-lav-suave" numberOfLines={1}>
                  {formatDateTime(m.createdAt)}
                  {m.note ? ` · ${m.note}` : ''}
                </Text>
              </View>
              <Text className={`text-[15px] font-semibold ${m.quantity > 0 ? 'text-sucesso' : 'text-erro'}`}>
                {m.quantity > 0 ? '+' : '−'}
                {formatQuantity(Math.abs(m.quantity), p.unit)}
              </Text>
            </View>
          )}
        />
      </KeyboardAvoidingView>
    </Tela>
  );
}
