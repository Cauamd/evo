import { formatBRL, formatBRLCompacto } from '@evo/core';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgTexto } from 'react-native-svg';

import { colors } from './tema';
import { Texto } from './Texto';

const MESES_CURTOS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

/**
 * Barras dos 12 meses (valores em centavos). O mês escolhido fica em índigo e os outros em lavanda. Tocar numa
 * barra mostra o valor dela. Um gráfico sem dado de verdade não é desenhado: quem chama mostra o estado vazio.
 */
export function BarrasMensais({ valores, atual, rotuloUnidade = 'faturado' }: { valores: number[]; atual: number; rotuloUnidade?: string }) {
  const [largura, setLargura] = useState(0);
  const [escolhido, setEscolhido] = useState(atual);
  const altura = 160;
  const rodape = 20;
  const maximo = Math.max(...valores.map(Math.abs), 1);
  const passo = largura / 12;
  const larguraBarra = Math.min(22, Math.max(8, passo - 8));
  const lista = MESES_CURTOS.map((m, i) => ({ m, v: valores[i] ?? 0 }));
  const sel = lista[escolhido] ?? lista[0];
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`Valor por mês (${rotuloUnidade}): ${lista.map((d) => `${d.m} ${formatBRL(d.v)}`).join(', ')}`}>
      <View className="mb-2 flex-row items-baseline gap-2">
        <Texto v="dado" style={{ fontSize: 18 }}>
          {formatBRL(sel?.v ?? 0)}
        </Texto>
        <Texto v="legenda" cor="inkSoft">
          {sel?.m} · {rotuloUnidade}
        </Texto>
      </View>
      <View onLayout={(e) => setLargura(e.nativeEvent.layout.width)} style={{ height: altura + rodape }}>
        {largura > 0 ? (
          <Svg width={largura} height={altura + rodape}>
            {lista.map((d, i) => {
              const h = d.v !== 0 ? Math.max(4, (Math.abs(d.v) / maximo) * (altura - 8)) : 2;
              const x = i * passo + (passo - larguraBarra) / 2;
              return (
                <G key={d.m}>
                  <Rect
                    x={x}
                    y={altura - h}
                    width={larguraBarra}
                    height={h}
                    rx={6}
                    fill={d.v < 0 ? colors.erroInk : i === escolhido ? colors.indigo : colors.lavDeco}
                    fillOpacity={i === escolhido ? 1 : 0.7}
                  />
                  <SvgTexto x={x + larguraBarra / 2} y={altura + 14} fontSize={10} fill={colors.inkSoft} textAnchor="middle">
                    {d.m}
                  </SvgTexto>
                </G>
              );
            })}
          </Svg>
        ) : null}
        <View className="absolute inset-0 flex-row">
          {lista.map((d, i) => (
            <Pressable key={d.m} accessibilityRole="button" accessibilityLabel={`${d.m}: ${formatBRL(d.v)}`} onPress={() => setEscolhido(i)} style={{ flex: 1 }} />
          ))}
        </View>
      </View>
    </View>
  );
}

/** Barras horizontais (top produtos, formas de pagamento). `valor` em centavos. */
export function BarrasH({ dados }: { dados: { nome: string; valor: number }[] }) {
  const maximo = Math.max(...dados.map((d) => d.valor), 1);
  return (
    <View className="gap-3">
      {dados.map((d) => (
        <View key={d.nome}>
          <View className="mb-1 flex-row items-baseline justify-between gap-3">
            <Texto v="corpo" style={{ fontSize: 14, flex: 1 }} numberOfLines={1}>
              {d.nome}
            </Texto>
            <Texto v="dado" style={{ fontSize: 14 }}>
              {formatBRL(d.valor)}
            </Texto>
          </View>
          <View className="h-2 overflow-hidden rounded-full bg-indigo/10">
            <View style={{ width: `${(d.valor / maximo) * 100}%` }} className="h-full rounded-full bg-indigo" />
          </View>
        </View>
      ))}
    </View>
  );
}

const CORES_ROSCA = [colors.brandSolid, colors.brand, colors.lavDeco, '#8FA8FF', '#C6C9E7', colors.surface2];

/** Rosca com total no centro e legenda embaixo. `valor` em centavos; até 6 fatias (quem chama junta o resto em "Outros"). */
export function Rosca({ dados, centro }: { dados: { nome: string; valor: number }[]; centro: string }) {
  const total = dados.reduce((s, d) => s + d.valor, 0) || 1;
  const raio = 72;
  const volta = 2 * Math.PI * raio;
  const folga = dados.length > 1 ? 4 : 0;
  const fatias = dados.map((d, i) => ({ ...d, cor: CORES_ROSCA[i % CORES_ROSCA.length]!, parte: d.valor / total, inicio: dados.slice(0, i).reduce((s, x) => s + x.valor, 0) / total }));
  return (
    <View accessibilityLabel={dados.map((d) => `${d.nome} ${formatBRL(d.valor)}`).join(', ')}>
      <View className="items-center justify-center">
        <Svg width={180} height={180}>
          {fatias.map((f) => (
            <Circle key={f.nome} cx={90} cy={90} r={raio} fill="none" stroke={f.cor} strokeWidth={28} strokeDasharray={[Math.max(1, f.parte * volta - folga), volta]} strokeDashoffset={-f.inicio * volta} transform="rotate(-90 90 90)" />
          ))}
        </Svg>
        <View pointerEvents="none" style={{ position: 'absolute' }} className="items-center">
          <Texto v="dado" style={{ fontSize: 18, lineHeight: 24 }}>
            {formatBRLCompacto(total)}
          </Texto>
          <Texto v="legenda" cor="inkSoft">
            {centro}
          </Texto>
        </View>
      </View>
      <View className="mt-4 gap-2">
        {fatias.map((f) => (
          <View key={f.nome} className="flex-row items-center gap-2.5">
            <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: f.cor }} />
            <Texto v="corpo" numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>
              {f.nome}
            </Texto>
            <Texto v="dado" cor="inkSoft" style={{ fontSize: 14 }}>
              {Math.round(f.parte * 100)}%
            </Texto>
            <Texto v="dado" className="text-right" style={{ fontSize: 14, minWidth: 96 }}>
              {formatBRL(f.valor)}
            </Texto>
          </View>
        ))}
      </View>
    </View>
  );
}
