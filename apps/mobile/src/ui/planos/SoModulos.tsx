import { planById, planPriceLabel } from '@evo/core';
import { Boxes, ChartColumn, Check, Globe, LayoutDashboard, Package, Receipt, ShoppingBag, Truck, UsersRound, Workflow, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { NIVEIS_SITE, OFERTAS, ROTULO_SITE, SITE_DESCRICAO, SITE_MODELOS, SITE_NIVEIS, type NivelSite } from '@/lib/vitrine';
import { Card, Chip, Icone, MiniBotao, Nota, Texto } from '@/ui/evo';

import { ModelosSite } from './ModelosSite';

const ICONES: Record<string, LucideIcon> = { dashboard: LayoutDashboard, clientes: UsersRound, produtos: Package, vendas: ShoppingBag, funil: Workflow, compras: Truck, 'estoque-caixa': Boxes, equipe: Receipt, relatorios: ChartColumn };

export interface Escolha {
  modulos: string[];
  site: NivelSite | null;
  modelo: string | null;
}
export const ESCOLHA_VAZIA: Escolha = { modulos: [], site: null, modelo: null };

/** Nomes do que foi marcado, na ordem da vitrine. */
export function nomesDaEscolha(e: Escolha): string[] {
  const nomes = OFERTAS.filter((o) => e.modulos.includes(o.id)).map((o) => o.nome);
  const modelo = SITE_MODELOS.find((m) => m.id === e.modelo)?.nome;
  if (e.site) nomes.push(`Landing page ${ROTULO_SITE[e.site]}${modelo ? ` (modelo ${modelo})` : ''}`);
  return nomes;
}
export const mensagemModulos = (e: Escolha) => `Olá! Quero um orçamento da Evo só com estes módulos: ${nomesDaEscolha(e).join(', ')}.`;

/** "Só módulos": marca o que quer e pede o orçamento pelo WhatsApp (o botão fica no pé da tela). */
export function SoModulos({ valor: e, onChange, onQueroPro }: { valor: Escolha; onChange: (e: Escolha) => void; onQueroPro: () => void }) {
  const alternar = (id: string) => onChange({ ...e, modulos: e.modulos.includes(id) ? e.modulos.filter((x) => x !== id) : [...e.modulos, id] });
  return (
    <View className="gap-3">
      {OFERTAS.map((o) => {
        const on = e.modulos.includes(o.id);
        return (
          <Pressable key={o.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${o.nome}: ${o.descricao}`} onPress={() => alternar(o.id)} className={`flex-row items-center gap-3 rounded-card border bg-white p-4 active:opacity-80 ${on ? 'border-indigo' : 'border-line-light'}`}>
            <View className={`h-10 w-10 items-center justify-center rounded-[12px] ${on ? 'bg-indigo' : 'bg-lav-clara'}`}>
              <Icone icone={ICONES[o.id] ?? Package} tamanho={20} cor={on ? 'lavClara' : 'indigo'} />
            </View>
            <View className="min-w-0 flex-1">
              <Texto v="corpo" peso={500}>
                {o.nome}
              </Texto>
              <Texto v="legenda" cor="inkSoft">
                {o.descricao}
              </Texto>
            </View>
            <View className={`h-6 w-6 items-center justify-center rounded-[7px] border ${on ? 'border-indigo bg-indigo' : 'border-line-light-hover bg-white'}`}>{on ? <Icone icone={Check} tamanho={14} cor="lavClara" /> : null}</View>
          </Pressable>
        );
      })}
      <Card className="gap-3">
        <View className="flex-row items-start gap-3">
          <View className="h-10 w-10 items-center justify-center rounded-[12px] bg-lav-clara">
            <Icone icone={Globe} tamanho={20} cor="indigo" />
          </View>
          <View className="min-w-0 flex-1">
            <Texto v="corpo" peso={500}>
              Landing page (avulso)
            </Texto>
            <Texto v="legenda" cor="inkSoft">
              {SITE_DESCRICAO}
            </Texto>
          </View>
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel="Nível da landing page" className="flex-row flex-wrap gap-2">
          {NIVEIS_SITE.map((n) => (
            <Chip key={n} rotulo={ROTULO_SITE[n]} ativo={e.site === n} onPress={() => onChange(e.site === n ? { ...e, site: null, modelo: null } : { ...e, site: n })} />
          ))}
        </View>
        {e.site ? (
          <>
            <Texto v="legenda" cor="inkSoft">
              {ROTULO_SITE[e.site]}: {SITE_NIVEIS[e.site]}. Escolha um modelo:
            </Texto>
            <ModelosSite valor={e.modelo} onChange={(modelo) => onChange({ ...e, modelo })} />
            <Texto v="legenda" cor="inkSoft">
              Modelos ilustrativos. A Evo envia exemplos reais pelo WhatsApp.
            </Texto>
          </>
        ) : null}
      </Card>
      {e.modulos.length === OFERTAS.length ? (
        <View className="gap-2">
          <Nota texto={`Vale mais a pena pelo plano: com todos os módulos marcados, o Pro custa ${planPriceLabel(planById('pro'))} e o Completo já traz a Equipe.`} />
          <MiniBotao titulo="Quero o Pro" onPress={onQueroPro} />
        </View>
      ) : null}
    </View>
  );
}
