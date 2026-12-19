import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { ContaSheet } from './ContaSheet';
import { LiberarSheet, type AlvoLiberar } from './Liberar';
import { MenuMais } from './MenuMais';
import { MenuRapido } from './MenuRapido';

export type FolhaCasca = 'criar' | 'mais' | 'conta';

type Contexto = {
  /** Folha aberta agora (ou nenhuma). */
  aberta: FolhaCasca | null;
  abrir: (folha: FolhaCasca) => void;
  fechar: () => void;
  /** Explica o plano mínimo de um módulo ou recurso travado. */
  liberar: (alvo: AlvoLiberar) => void;
};

const CascaContext = createContext<Contexto | null>(null);

type Estado = Contexto & { alvo: AlvoLiberar | null; liberando: boolean; fecharLiberar: () => void };
const EstadoContext = createContext<Estado | null>(null);

/**
 * Guarda qual folha da casca está aberta. Fica acima do `PortalProvider`: o conteúdo das folhas é desenhado lá,
 * e também precisa abrir a Conta ou o "Liberar". As folhas em si ficam em `CascaFolhas`, dentro do portal.
 */
export function CascaProvider({ children }: { children: ReactNode }) {
  const [aberta, setAberta] = useState<FolhaCasca | null>(null);
  const abrir = useCallback((folha: FolhaCasca) => setAberta(folha), []);
  const fechar = useCallback(() => setAberta(null), []);
  // Guarda o alvo depois de fechar, para o texto não sumir durante a animação de saída.
  const [alvo, setAlvo] = useState<AlvoLiberar | null>(null);
  const [liberando, setLiberando] = useState(false);
  const liberar = useCallback((a: AlvoLiberar) => {
    setAberta(null);
    setAlvo(a);
    setLiberando(true);
  }, []);
  const fecharLiberar = useCallback(() => setLiberando(false), []);
  const valor = useMemo(() => ({ aberta, abrir, fechar, liberar }), [aberta, abrir, fechar, liberar]);
  const estado = useMemo(() => ({ ...valor, alvo, liberando, fecharLiberar }), [valor, alvo, liberando, fecharLiberar]);
  return (
    <CascaContext.Provider value={valor}>
      <EstadoContext.Provider value={estado}>{children}</EstadoContext.Provider>
    </CascaContext.Provider>
  );
}

/** As folhas da casca: "Criar" (botão +), "Mais", "Conta" (avatar) e "Liberar". */
export function CascaFolhas() {
  const e = useContext(EstadoContext);
  if (!e) return null;
  return (
    <>
      <MenuRapido aberta={e.aberta === 'criar'} aoFechar={e.fechar} />
      <MenuMais aberta={e.aberta === 'mais'} aoFechar={e.fechar} />
      <ContaSheet aberta={e.aberta === 'conta'} aoFechar={e.fechar} />
      <LiberarSheet alvo={e.alvo} aberta={e.liberando} aoFechar={e.fecharLiberar} />
    </>
  );
}

export function useCasca(): Contexto {
  const ctx = useContext(CascaContext);
  if (!ctx) throw new Error('useCasca fora do CascaProvider.');
  return ctx;
}
