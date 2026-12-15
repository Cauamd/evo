import { accessibleBrand, brandInitials } from '@evo/core';
import { useActiveBrand } from '@evo/data';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Image, View } from 'react-native';

import { Texto } from '@/ui/evo/Texto';

/** Cores da marca própria no app (F4 T9). Null = padrão Evo. O coral do botão principal não muda. */
export interface CoresMarca {
  cor: string;
  texto: string;
}

const MarcaContext = createContext<CoresMarca | null>(null);

/** Fica dentro do CompanyProvider; fora dele (login), o app usa o padrão Evo. */
export function MarcaProvider({ children }: { children: ReactNode }) {
  const { brand, custom } = useActiveBrand();
  const valor = useMemo(() => {
    if (!custom) return null;
    const c = accessibleBrand(brand.primary);
    return { cor: c.brand, texto: c.contrastText };
  }, [brand.primary, custom]);
  return <MarcaContext.Provider value={valor}>{children}</MarcaContext.Provider>;
}

export function useCoresMarca(): CoresMarca | null {
  return useContext(MarcaContext);
}

/** Logo da empresa (ou iniciais na cor da marca) com o nome do negócio. */
export function MarcaEmpresa({ tamanho = 28 }: { tamanho?: number }) {
  const { brand, logoUrl, name, custom } = useActiveBrand();
  const c = accessibleBrand(brand.primary);
  const raio = custom && brand.corners === 'reto' ? 4 : tamanho / 4;
  return (
    <View className="min-w-0 flex-1 flex-row items-center gap-2">
      {logoUrl ? (
        <Image source={{ uri: logoUrl }} accessibilityIgnoresInvertColors style={{ width: tamanho, height: tamanho, borderRadius: raio, backgroundColor: '#ffffff' }} />
      ) : custom ? (
        <View style={{ width: tamanho, height: tamanho, borderRadius: raio, backgroundColor: c.brand }} className="items-center justify-center">
          <Texto v="legenda" peso={600} style={{ color: c.contrastText, fontSize: tamanho * 0.38 }}>
            {brandInitials(name)}
          </Texto>
        </View>
      ) : null}
      <Texto v="legenda" cor="lavSuave" numberOfLines={1} style={{ flex: 1 }}>
        {name}
      </Texto>
    </View>
  );
}
