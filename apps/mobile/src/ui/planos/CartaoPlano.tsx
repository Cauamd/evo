import { PLANS, formatBRL, freeMonths, limitText, type BillingCycle, type LimitKind, type PlanInfo } from '@evo/core';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Check, Layers, Lock, Star } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { rota } from '@/lib/ir';
import { RESUMO_PLANO, ROTA_DO_RECURSO, SELO_PLANO, novidadesDo, planoAnual } from '@/lib/vitrine';
import { Botao, Icone, Texto } from '@/ui/evo';

const LIMITES: LimitKind[] = ['products', 'customers', 'sales', 'users'];

function Pilula({ texto, escuro, forte }: { texto: string; escuro: boolean; forte?: boolean }) {
  return (
    <View className={`rounded-full px-2.5 py-1 ${escuro ? 'bg-white/10' : forte ? 'bg-ink' : 'bg-lav-clara'}`}>
      <Texto v="legenda" peso={600} cor={escuro || forte ? 'lavClara' : 'indigo'} style={{ fontSize: 12, lineHeight: 16 }}>
        {texto}
      </Texto>
    </View>
  );
}

/** Cartão de um plano: preço no ciclo escolhido, o que traz de novo e o botão de contratar. */
export function CartaoPlano({ plano, ciclo, largura, atual, sugerido, aguardando, principal, onEscolher }: { plano: PlanInfo; ciclo: BillingCycle; largura: number; atual: boolean; sugerido: boolean; aguardando: boolean; principal: boolean; onEscolher: () => void }) {
  const router = useRouter();
  const deluxe = plano.id === 'deluxe';
  const gratis = plano.priceCents.monthly === 0;
  const anterior = PLANS[PLANS.findIndex((p) => p.id === plano.id) - 1];
  const selo = SELO_PLANO[plano.id];
  const suave = deluxe ? 'lavSuave' : 'inkSoft';
  const texto = deluxe ? 'lavClara' : 'ink';
  const item = (chave: string, filho: ReactNode) => (
    <View key={chave} className="flex-row items-start gap-2.5">
      <View className={`mt-0.5 h-5 w-5 items-center justify-center rounded-full ${deluxe ? 'bg-white/10' : 'bg-lav-clara'}`}>
        <Icone icone={Check} tamanho={12} cor={deluxe ? 'lavDeco' : 'indigo'} />
      </View>
      {filho}
    </View>
  );
  const corpo = (
    <View className="flex-1 p-5">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Texto v="h3" cor={texto} accessibilityRole="header">
          {plano.name}
        </Texto>
        <View className="flex-row flex-wrap gap-1.5">
          {atual ? <Pilula texto="Seu plano" escuro={deluxe} /> : aguardando ? <Pilula texto="Aguardando confirmação" escuro={deluxe} /> : sugerido ? <Pilula texto="Sugerido para você" escuro={deluxe} /> : selo ? <Pilula texto={selo} escuro={deluxe} forte={!gratis} /> : null}
        </View>
      </View>
      <Texto v="corpo" cor={suave} className="mt-2" style={{ fontSize: 15, minHeight: 48 }}>
        {plano.audience}
      </Texto>
      <View className="mt-4 flex-row items-baseline gap-1">
        <Texto v="dado" cor={texto} style={{ fontSize: 28, lineHeight: 36 }}>
          {gratis ? 'R$ 0' : formatBRL(plano.priceCents[ciclo])}
        </Texto>
        {gratis ? null : (
          <Texto v="corpo" cor={suave} style={{ fontSize: 15 }}>
            {ciclo === 'monthly' ? '/mês' : '/ano'}
          </Texto>
        )}
      </View>
      <Texto v="legenda" cor={suave}>
        {gratis ? 'Sem cartão e sem prazo para acabar.' : ciclo === 'yearly' ? `Sai por ${formatBRL(planoAnual(plano))}/mês · ${freeMonths(plano)} meses grátis` : `ou ${formatBRL(plano.priceCents.yearly)} no anual`}
      </Texto>

      <View className="mt-5 gap-2.5">
        {gratis ? (
          <>
            {[RESUMO_PLANO[plano.id], ...LIMITES.map((k) => `Até ${limitText(plano.limits[k], k)}`)].map((t) =>
              item(t, (
                <Texto v="corpo" style={{ flex: 1, fontSize: 15 }}>
                  {t}
                </Texto>
              )),
            )}
            <Texto v="legenda" cor="inkSoft" className="pt-2">
              Não inclui:
            </Texto>
            {novidadesDo('pro').slice(0, 5).map((f) => (
              <View key={f.id} accessible accessibilityLabel={`${f.name}, não incluso`} className="flex-row items-start gap-2.5">
                <View className="mt-1">
                  <Icone icone={Lock} tamanho={14} cor="inkSoft" />
                </View>
                <Texto v="corpo" cor="inkSoft" style={{ flex: 1, fontSize: 15 }}>
                  {f.name}
                </Texto>
              </View>
            ))}
          </>
        ) : (
          <>
            <View className={`flex-row items-center gap-2.5 rounded-[12px] px-3 py-2 ${deluxe ? 'bg-white/5' : 'bg-lav-clara'}`}>
              <Icone icone={Layers} tamanho={16} cor={suave} />
              <Texto v="corpo" cor={deluxe ? 'lavSuave' : 'ink'} style={{ fontSize: 15 }}>
                Tudo do {anterior?.name}, mais:
              </Texto>
            </View>
            {item('resumo', (
              <Texto v="corpo" peso={500} cor={texto} style={{ flex: 1, fontSize: 15 }}>
                {RESUMO_PLANO[plano.id]}
              </Texto>
            ))}
            {deluxe
              ? null
              : novidadesDo(plano.id).map((f) =>
                  item(f.id, (
                    <Texto v="corpo" style={{ flex: 1, fontSize: 15 }}>
                      {f.name}
                    </Texto>
                  )),
                )}
          </>
        )}
        {deluxe ? (
          <View className="mt-1 gap-1 rounded-[18px] border border-line bg-white/5 p-4">
            <View className="mb-1 flex-row items-center gap-2">
              <Icone icone={Star} tamanho={16} cor="lavDeco" />
              <Texto v="tag" cor="lavDeco" style={{ textTransform: 'uppercase' }}>
                Só no Deluxe
              </Texto>
            </View>
            {novidadesDo('deluxe').map((f) => {
              const destino = ROTA_DO_RECURSO[f.id];
              return (
                <Pressable key={f.id} disabled={!destino} accessibilityRole={destino ? 'link' : 'text'} accessibilityLabel={`${f.name}. ${f.benefit}${destino ? ' Ver como fica.' : ''}`} onPress={() => destino && router.push(rota(destino))} className="min-h-11 justify-center py-1.5 active:opacity-70">
                  <Texto v="corpo" peso={500} cor="lavClara" style={{ fontSize: 14, lineHeight: 20 }}>
                    {f.name}
                    {destino ? (
                      <Texto v="legenda" cor="lavDeco" style={{ fontSize: 12 }}>
                        {'  ver como fica →'}
                      </Texto>
                    ) : null}
                  </Texto>
                  <Texto v="legenda" cor="lavSuave">
                    {f.benefit}
                  </Texto>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
      <View className="mt-auto pt-5">
        <Botao
          titulo={atual ? 'Seu plano atual' : aguardando ? 'Aguardando confirmação' : gratis ? 'Começar grátis' : `Quero o ${plano.name}`}
          variante={principal ? 'primario' : 'secundario'}
          tamanho="lg"
          cheio
          desabilitado={atual || aguardando}
          onPress={onEscolher}
        />
      </View>
    </View>
  );
  return deluxe ? (
    <LinearGradient colors={['#12143a', '#0a0b1e']} style={{ width: largura, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(168,163,227,0.45)' }}>
      {corpo}
    </LinearGradient>
  ) : (
    <View style={{ width: largura }} className={`rounded-[24px] border bg-white ${sugerido ? 'border-indigo' : 'border-line-light'}`}>
      {corpo}
    </View>
  );
}
