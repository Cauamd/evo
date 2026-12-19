import { accessibleBrand, brandInitials, formatBRL, isHex, EVO_BRAND, type Brand } from '@evo/core';
import { useState } from 'react';
import { Image, View } from 'react-native';

import { Chips, Texto } from '@/ui/evo';

type Vista = 'painel' | 'recibo' | 'orcamento';
const corDe = (m: Brand) => accessibleBrand(isHex(m.primary) ? m.primary : EVO_BRAND.primary);
const ITENS = [
  ['Caixa de papelão M ×20', 6400],
  ['Fita adesiva ×4', 3160],
] as const;

/** Logo enviado ou as iniciais do negócio na cor principal. */
export function LogoMarca({ marca, logoUrl, nome, tamanho }: { marca: Brand; logoUrl: string | null; nome: string; tamanho: number }) {
  const c = corDe(marca);
  const raio = marca.corners === 'reto' ? 4 : tamanho / 4;
  if (logoUrl) return <Image source={{ uri: logoUrl }} accessibilityLabel={`Logo de ${nome}`} style={{ width: tamanho, height: tamanho, borderRadius: raio }} />;
  return (
    <View style={{ width: tamanho, height: tamanho, borderRadius: raio, backgroundColor: c.brand }} className="items-center justify-center">
      <Texto v="legenda" peso={600} style={{ color: c.contrastText, fontSize: tamanho * 0.38, lineHeight: tamanho * 0.5 }}>
        {brandInitials(nome)}
      </Texto>
    </View>
  );
}

/** Prévia ao vivo: muda a cada escolha, antes de salvar. */
export function PreviaMarca({ marca, logoUrl, nome }: { marca: Brand; logoUrl: string | null; nome: string }) {
  const [vista, setVista] = useState<Vista>('painel');
  const c = corDe(marca);
  const reto = marca.corners === 'reto';
  const raio = reto ? 4 : 14;
  const folga = marca.density === 'compacta' ? 12 : 18;
  const segunda = isHex(marca.secondary) ? marca.secondary : EVO_BRAND.secondary;
  const total = ITENS.reduce((t, [, v]) => t + v, 0);
  return (
    <View className="gap-3">
      <Chips
        rotulo="Prévia"
        valor={vista}
        onChange={setVista}
        opcoes={[
          { id: 'painel', rotulo: 'Painel' },
          { id: 'recibo', rotulo: 'Recibo' },
          { id: 'orcamento', rotulo: 'Orçamento' },
        ]}
      />
      {vista === 'painel' ? (
        <View style={{ borderRadius: raio, backgroundColor: marca.theme === 'escuro' ? '#0d0e12' : '#0a0b1e' }} className="p-2">
          <View className="flex-row items-center gap-2 px-2 pb-2 pt-1">
            <LogoMarca marca={marca} logoUrl={logoUrl} nome={nome} tamanho={24} />
            <Texto v="legenda" cor="lavClara" numberOfLines={1} style={{ flex: 1, fontSize: 12 }}>
              {nome}
            </Texto>
          </View>
          <View style={{ padding: folga, borderRadius: raio }} className={marca.theme === 'claro' ? 'bg-white' : 'bg-lav-clara'}>
            <Texto v="legenda" cor="inkSoft" style={{ fontSize: 12 }}>
              Bom dia!
            </Texto>
            <Texto v="corpo" peso={500} style={{ fontSize: 18, lineHeight: 24 }}>
              Vendas do mês
            </Texto>
            <View className="mt-2 flex-row gap-2">
              {(
                [
                  ['Faturamento', 1824000],
                  ['A receber', 231000],
                ] as const
              ).map(([l, v]) => (
                <View key={l} style={{ borderRadius: raio, padding: folga / 1.5 }} className="flex-1 border border-line-light bg-white">
                  <Texto v="legenda" cor="inkSoft" style={{ fontSize: 11, lineHeight: 15 }}>
                    {l}
                  </Texto>
                  <Texto v="dado" numberOfLines={1} style={{ fontSize: 13 }}>
                    {formatBRL(v)}
                  </Texto>
                </View>
              ))}
            </View>
            <View className="mt-2 h-16 flex-row items-end gap-1.5" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {[40, 62, 35, 80, 55, 90, 70].map((h, i) => (
                <View key={i} className="flex-1" style={{ height: `${h}%`, backgroundColor: i === 5 ? c.brand : segunda, opacity: i === 5 ? 1 : 0.45, borderRadius: reto ? 1 : 4 }} />
              ))}
            </View>
            <View className="mt-3 self-start px-3 py-1.5" style={{ backgroundColor: c.brand, borderRadius: reto ? 4 : 10 }}>
              <Texto v="legenda" peso={500} style={{ color: c.contrastText, fontSize: 12 }}>
                Nova venda
              </Texto>
            </View>
          </View>
        </View>
      ) : (
        <View style={{ borderRadius: raio, padding: folga }} className="border border-line-light bg-white">
          <View className="flex-row items-center gap-3 border-b pb-3" style={{ borderBottomColor: c.brand }}>
            <LogoMarca marca={marca} logoUrl={logoUrl} nome={nome} tamanho={40} />
            <View className="min-w-0 flex-1">
              <Texto v="corpo" peso={600} numberOfLines={1} style={{ fontSize: 15 }}>
                {nome}
              </Texto>
              <Texto v="legenda" cor="inkSoft" numberOfLines={1} style={{ fontSize: 11 }}>
                {[marca.business.doc, marca.business.phone].filter(Boolean).join(' · ') || 'CNPJ e telefone aparecem aqui'}
              </Texto>
            </View>
            <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: c.brand }}>
              <Texto v="legenda" peso={500} style={{ color: c.contrastText, fontSize: 10, lineHeight: 14 }}>
                {vista === 'recibo' ? 'RECIBO #128' : 'ORÇAMENTO #42'}
              </Texto>
            </View>
          </View>
          <View className="mt-3 gap-1.5">
            {ITENS.map(([l, v]) => (
              <View key={l} className="flex-row justify-between">
                <Texto v="legenda">{l}</Texto>
                <Texto v="dado" style={{ fontSize: 13 }}>
                  {formatBRL(v)}
                </Texto>
              </View>
            ))}
            <View className="mt-1 flex-row justify-between border-t border-line-light pt-2">
              <Texto v="corpo" peso={600}>
                Total
              </Texto>
              <Texto v="dado">{formatBRL(total)}</Texto>
            </View>
          </View>
          {marca.business.address ? (
            <Texto v="legenda" cor="inkSoft" className="mt-3 text-center">
              {marca.business.address}
            </Texto>
          ) : null}
          <Texto v="legenda" cor="inkSoft" className="mt-3 text-center">
            {vista === 'recibo' ? marca.business.receiptFooter : marca.business.thanks}
          </Texto>
        </View>
      )}
    </View>
  );
}
