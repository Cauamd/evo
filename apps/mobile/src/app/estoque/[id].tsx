import { ADJUSTMENT_REASONS, adjustStockSchema, fimDeFrase, formatDateTime, formatQuantity, movementLabel, quantityUnitError, unitAllowsFraction } from '@evo/core';
import { useAdjustStock, usePermissions, useProducts, useStockMovements, useWritable } from '@evo/data';
import { useLocalSearchParams } from 'expo-router';
import { ArrowDownToLine, SlidersHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { PageLista } from '@/ui/casca/PageLista';
import { Aviso, Botao, Campo, Card, Chip, ErroTela, LinhaBotoes, Sheet, Skeleton, Texto } from '@/ui/evo';

type Modo = 'entry' | 'adjustment';
type Motivo = (typeof ADJUSTMENT_REASONS)[number]['value'];

export default function EstoqueItem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: produtos, isLoading } = useProducts();
  const p = produtos?.find((x) => x.id === id);
  const movs = useStockMovements(id ?? null);
  const { can } = usePermissions();
  const escreve = useWritable();
  const ajustar = useAdjustStock();
  const [modo, setModo] = useState<Modo | null>(null);
  const [sentido, setSentido] = useState<'menos' | 'mais'>('menos');
  const [qtd, setQtd] = useState('');
  const [motivo, setMotivo] = useState<Motivo>('loss');
  const [nota, setNota] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [msg, setMsg] = useState<{ tom: 'erro' | 'sucesso'; texto: string } | null>(null);

  if (isLoading)
    return (
      <Page titulo="Estoque" voltar>
        <Skeleton className="h-32 rounded-card" />
      </Page>
    );
  if (!p)
    return (
      <Page titulo="Estoque" voltar>
        <ErroTela texto="Não achei esse item." onTentar={() => void movs.refetch()} />
      </Page>
    );

  const n = Number(qtd.replace(',', '.'));
  const quantidade = modo === 'adjustment' && sentido === 'menos' ? -Math.abs(n) : Math.abs(n);
  const valores = { mode: modo ?? 'entry', quantity: Number.isFinite(n) ? quantidade : 0, reason: modo === 'adjustment' ? motivo : undefined, note: nota };
  const fechar = () => {
    setModo(null);
    setConfirmar(false);
  };

  const enviar = async () => {
    const v = adjustStockSchema.safeParse(valores);
    if (!v.success) return setMsg({ tom: 'erro', texto: v.error.issues[0]?.message ?? 'Confira os dados' });
    const erroUnidade = quantityUnitError(quantidade, p.unit);
    if (erroUnidade) return setMsg({ tom: 'erro', texto: erroUnidade });
    if (modo === 'adjustment' && !confirmar) return setConfirmar(true);
    try {
      const saldo = await ajustar.mutateAsync({ productId: p.id, values: valores });
      setMsg({ tom: 'sucesso', texto: fimDeFrase(`${modo === 'entry' ? 'Entrada registrada' : 'Ajuste registrado'}. Agora: ${formatQuantity(saldo, p.unit)}`) });
      fechar();
      setQtd('');
      setNota('');
    } catch (e) {
      setMsg({ tom: 'erro', texto: e instanceof Error ? e.message : 'Não deu para registrar.' });
      setConfirmar(false);
    }
  };

  const podeMexer = can('adjust_stock') && escreve;
  const cabecalho = (
    <>
      <Card className="gap-0.5">
        <Texto v="legenda" cor="inkSoft">
          Saldo
        </Texto>
        <Texto v="num" cor={p.stock <= 0 ? 'erroInk' : 'ink'} style={{ fontSize: 32, lineHeight: 36 }}>
          {formatQuantity(p.stock, p.unit)}
        </Texto>
        <Texto v="legenda" cor="inkSoft">
          Avisa ao chegar a {formatQuantity(p.minStock, p.unit)}
        </Texto>
      </Card>
      {msg ? <Aviso tom={msg.tom} texto={msg.texto} /> : null}
      {podeMexer ? (
        <LinhaBotoes>
          <Botao titulo="Entrada" icone={ArrowDownToLine} onPress={() => (setModo('entry'), setMsg(null))} />
          <Botao titulo="Ajustar" icone={SlidersHorizontal} variante="secundario" onPress={() => (setModo('adjustment'), setMsg(null))} />
        </LinhaBotoes>
      ) : null}
      <Texto v="tag" cor="inkSoft" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
        Histórico
      </Texto>
    </>
  );

  return (
    <>
      <PageLista
        titulo={p.name}
        voltar
        cabecalho={cabecalho}
        data={movs.data ?? []}
        keyExtractor={(m) => m.id}
        espaco={8}
        vazio={
          movs.isError ? (
            <ErroTela texto="Não deu para carregar o histórico." onTentar={() => void movs.refetch()} />
          ) : (
            <Texto v="legenda" cor="inkSoft">
              {movs.isLoading ? 'Carregando…' : 'Nenhum movimento ainda.'}
            </Texto>
          )
        }
        renderItem={({ item: m }) => (
          <View className="flex-row items-center gap-3 rounded-card border border-line-light bg-white px-4 py-3">
            <View className="min-w-0 flex-1">
              <Texto v="corpo" style={{ fontSize: 15 }}>
                {movementLabel(m.kind, m.reason)}
              </Texto>
              <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
                {formatDateTime(m.createdAt)}
                {m.note ? ` · ${m.note}` : ''}
              </Texto>
            </View>
            <Texto v="dado" peso={500} cor={m.quantity > 0 ? 'sucessoInk' : 'erroInk'}>
              {m.quantity > 0 ? '+' : '−'}
              {formatQuantity(Math.abs(m.quantity), p.unit)}
            </Texto>
          </View>
        )}
      />
      <Sheet
        aberta={!!modo}
        aoFechar={fechar}
        titulo={confirmar ? 'Confirmar ajuste' : modo === 'entry' ? 'Entrada de estoque' : 'Ajustar estoque'}
        descricao={confirmar ? `O saldo vai de ${formatQuantity(p.stock, p.unit)} para ${fimDeFrase(formatQuantity(p.stock + quantidade, p.unit))} O ajuste fica no histórico e não pode ser desfeito, só corrigido com outro ajuste.` : undefined}>
        <View className="gap-3 pb-2">
          {confirmar ? (
            <>
              {msg?.tom === 'erro' ? <Aviso tom="erro" texto={msg.texto} /> : null}
              <Botao titulo="Confirmar ajuste" variante="perigo" cheio tamanho="lg" onPress={() => void enviar()} carregando={ajustar.isPending} />
              <Botao titulo="Voltar" variante="fantasma" cheio onPress={() => setConfirmar(false)} />
            </>
          ) : (
            <>
              {modo === 'adjustment' ? (
                <View className="flex-row gap-2">
                  <Chip rotulo="Tirar" ativo={sentido === 'menos'} onPress={() => setSentido('menos')} />
                  <Chip rotulo="Somar" ativo={sentido === 'mais'} onPress={() => setSentido('mais')} />
                </View>
              ) : null}
              <Campo rotulo={modo === 'entry' ? 'Quantidade que chegou' : 'Quantidade'} keyboardType={unitAllowsFraction(p.unit) ? 'decimal-pad' : 'number-pad'} value={qtd} onChangeText={(t) => (setQtd(t), setMsg(null))} autoFocus />
              {modo === 'adjustment' ? (
                <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Motivo">
                  {ADJUSTMENT_REASONS.map((r) => (
                    <Chip key={r.value} rotulo={r.label} ativo={motivo === r.value} onPress={() => setMotivo(r.value)} />
                  ))}
                </View>
              ) : null}
              <Campo rotulo={modo === 'adjustment' && motivo === 'other' ? 'Observação' : 'Observação (opcional)'} value={nota} onChangeText={setNota} />
              {msg?.tom === 'erro' ? <Aviso tom="erro" texto={msg.texto} /> : null}
              <Botao titulo={modo === 'entry' ? 'Registrar entrada' : 'Continuar'} cheio tamanho="lg" onPress={() => void enviar()} carregando={ajustar.isPending} />
            </>
          )}
        </View>
      </Sheet>
    </>
  );
}
