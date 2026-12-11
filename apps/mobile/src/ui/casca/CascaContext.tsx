import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { ContaSheet } from './ContaSheet';
import { MenuMais } from './MenuMais';
import { MenuRapido } from './MenuRapido';

export type FolhaCasca = 'criar' | 'mais' | 'conta';

type Contexto = {
  /** Folha aberta agora (ou nenhuma). */
  aberta: FolhaCasca | null;
  abrir: (folha: FolhaCasca) => void;
  fechar: () => void;
};

const CascaContext = createContext<Contexto | null>(null);

/**
 * Guarda qual folha da casca está aberta e desenha as três: "Criar" (botão +), "Mais" e "Conta" (avatar).
 * Fica acima da navegação, por isso qualquer tela abre a Conta e a barra de abas abre as outras duas.
 */
export function CascaProvider({ children }: { children: ReactNode }) {
  const [aberta, setAberta] = useState<FolhaCasca | null>(null);
  const abrir = useCallback((folha: FolhaCasca) => setAberta(folha), []);
  const fechar = useCallback(() => setAberta(null), []);
  const valor = useMemo(() => ({ aberta, abrir, fechar }), [aberta, abrir, fechar]);
  return (
    <CascaContext.Provider value={valor}>
      {children}
      <MenuRapido aberta={aberta === 'criar'} aoFechar={fechar} />
      <MenuMais aberta={aberta === 'mais'} aoFechar={fechar} />
      <ContaSheet aberta={aberta === 'conta'} aoFechar={fechar} />
    </CascaContext.Provider>
  );
}

export function useCasca(): Contexto {
  const ctx = useContext(CascaContext);
  if (!ctx) throw new Error('useCasca fora do CascaProvider.');
  return ctx;
}
