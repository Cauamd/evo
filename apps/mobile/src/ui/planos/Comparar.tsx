import { LEVEL_LABEL, LIMIT_LABEL, PLANS, type LimitKind, type PlanId, type PlanInfo } from '@evo/core';
import { Check, ChevronDown, Minus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { GRUPOS_RECURSOS, OFERTAS, RECURSOS, nivelDaOferta } from '@/lib/vitrine';
import { Card, Icone, Texto } from '@/ui/evo';

type Celula = boolean | string | null;
interface Linha {
  id: string;
  rotulo: string;
  celula: (p: PlanInfo) => Celula;
  /** Texto ao abrir a linha: um só ou um por plano. */
  detalhe?: string | ((p: PlanInfo) => string | undefined);
}

const ordem = (id: PlanId) => PLANS.findIndex((p) => p.id === id);
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const LIMITES: LimitKind[] = ['products', 'customers', 'sales', 'users', 'units'];

const SECOES: { titulo: string; linhas: Linha[] }[] = [
  {
    titulo: 'Módulos',
    linhas: OFERTAS.map((o) => ({
      id: `m-${o.id}`,
      rotulo: o.nome,
      celula: (p) => {
        const n = nivelDaOferta(p.id, o);
        return n && LEVEL_LABEL[n];
      },
      detalhe: o.niveis
        ? (p) => {
            const n = nivelDaOferta(p.id, o);
            return n ? o.niveis?.[n] ?? o.descricao : undefined;
          }
        : o.descricao,
    })),
  },
  {
    titulo: 'Limites',
    linhas: LIMITES.map((k) => ({
      id: `l-${k}`,
      rotulo: `${maiuscula(LIMIT_LABEL[k].many)}${LIMIT_LABEL[k].per ? ` ${LIMIT_LABEL[k].per}` : ''}`,
      celula: (p) => (p.limits[k] === null ? 'Ilimitado' : String(p.limits[k])),
    })),
  },
  ...GRUPOS_RECURSOS.map((g) => ({
    titulo: g.titulo,
    linhas: g.ids.flatMap<Linha>((id) => {
      const f = RECURSOS.find((x) => x.id === id);
      return f ? [{ id: `f-${f.id}`, rotulo: f.name, celula: (p: PlanInfo) => ordem(p.id) >= ordem(f.minPlan), detalhe: f.benefit }] : [];
    }),
  })),
];

const COL = 108;
const ROTULO = 168;

function Valor({ v, plano, rotulo }: { v: Celula; plano: string; rotulo: string }) {
  const lido = `${rotulo}, ${plano}: ${v === true ? 'incluso' : v || 'não incluso'}`;
  return (
    <View accessible accessibilityLabel={lido} className="items-center justify-center">
      {v === true ? (
        <Icone icone={Check} tamanho={16} cor="sucessoInk" />
      ) : !v ? (
        <Icone icone={Minus} tamanho={16} cor="inkSoft" />
      ) : (
        <View className="rounded-full bg-lav-clara px-2 py-0.5">
          <Texto v="dado" cor="indigo" style={{ fontSize: 11, lineHeight: 16 }}>
            {v}
          </Texto>
        </View>
      )}
    </View>
  );
}

/** Tabela "Compare por módulo e nível": rola para o lado e cada linha abre a explicação. */
export function Comparar({ sugerido }: { sugerido: PlanId | undefined }) {
  const [abertas, setAbertas] = useState<string[]>([]);
  const alternar = (id: string) => setAbertas((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  return (
    <Card className="p-0">
      <View className="px-4 pb-3 pt-4">
        <Texto v="h4" accessibilityRole="header">
          Compare por módulo e nível
        </Texto>
        <Texto v="legenda" cor="inkSoft">
          Toque numa linha para ver o que ela faz em cada plano. Arraste para o lado para ver todos.
        </Texto>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ width: ROTULO + COL * PLANS.length }}>
          <View className="flex-row border-b border-line-light">
            <View style={{ width: ROTULO }} className="justify-center px-4 py-2">
              <Texto v="legenda" cor="inkSoft">
                Recurso
              </Texto>
            </View>
            {PLANS.map((p) => (
              <View key={p.id} style={{ width: COL }} className={`items-center justify-center py-2 ${p.id === sugerido ? 'bg-lav-clara' : ''}`}>
                <Texto v="corpo" peso={600} style={{ fontSize: 14, lineHeight: 18 }}>
                  {p.name}
                </Texto>
                {p.id === sugerido ? (
                  <Texto v="legenda" cor="indigo" style={{ fontSize: 11, lineHeight: 14 }}>
                    Sugerido
                  </Texto>
                ) : null}
              </View>
            ))}
          </View>
          {SECOES.map((s) => (
            <View key={s.titulo}>
              <View className="bg-lav-clara px-4 py-2">
                <Texto v="tag" cor="inkSoft" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
                  {s.titulo}
                </Texto>
              </View>
              {s.linhas.map((l) => {
                const on = abertas.includes(l.id);
                return (
                  <View key={l.id} className="border-t border-line-light">
                    <Pressable disabled={!l.detalhe} accessibilityRole={l.detalhe ? 'button' : 'text'} accessibilityState={l.detalhe ? { expanded: on } : {}} accessibilityLabel={l.rotulo} onPress={() => alternar(l.id)} className="min-h-12 flex-row items-center active:opacity-70">
                      <View style={{ width: ROTULO }} className="flex-row items-center gap-1.5 px-3 py-2">
                        <View style={{ width: 16, transform: [{ rotate: on ? '180deg' : '0deg' }] }}>{l.detalhe ? <Icone icone={ChevronDown} tamanho={16} cor="inkSoft" /> : null}</View>
                        <Texto v="legenda" style={{ flex: 1, fontSize: 13, lineHeight: 18 }}>
                          {l.rotulo}
                        </Texto>
                      </View>
                      {PLANS.map((p) => (
                        <View key={p.id} style={{ width: COL }} className="px-1">
                          <Valor v={l.celula(p)} plano={p.name} rotulo={l.rotulo} />
                        </View>
                      ))}
                    </Pressable>
                    {on && l.detalhe ? (
                      typeof l.detalhe === 'string' ? (
                        <Texto v="legenda" cor="inkSoft" className="px-4 pb-3" style={{ maxWidth: 320 }}>
                          {l.detalhe}
                        </Texto>
                      ) : (
                        <View className="flex-row pb-3">
                          <Texto v="legenda" cor="inkSoft" className="px-4" style={{ width: ROTULO, fontSize: 12 }}>
                            Em cada plano:
                          </Texto>
                          {PLANS.map((p) => (
                            <Texto key={p.id} v="legenda" cor="inkSoft" className="px-1 text-center" style={{ width: COL, fontSize: 11, lineHeight: 15 }}>
                              {(typeof l.detalhe === 'function' ? l.detalhe(p) : undefined) ?? '—'}
                            </Texto>
                          ))}
                        </View>
                      )
                    ) : null}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </ScrollView>
    </Card>
  );
}
