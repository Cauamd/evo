import { createContext, Fragment, useCallback, useContext, useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

type Contexto = { montar: (id: string, no: ReactNode) => void; desmontar: (id: string) => void };
const PortalContext = createContext<Contexto | null>(null);

/**
 * Lugar onde as folhas (`Sheet`) são desenhadas: uma camada por cima de toda a navegação, na mesma janela
 * do app. Fica dentro dos providers de dados, então o conteúdo das folhas enxerga os mesmos hooks.
 *
 * A camada é uma `View` comum com `box-none`. Não use `GestureHandlerRootView` aqui: no Android o gerenciador
 * nativo dela ignora `pointerEvents`, e uma camada de tela cheia engole todos os toques do app. A raiz de
 * gestos fica uma só, em volta do app inteiro (`RootLayout`).
 */
export function PortalProvider({ children }: { children: ReactNode }) {
  const [itens, setItens] = useState<Record<string, ReactNode>>({});
  const montar = useCallback((id: string, no: ReactNode) => setItens((p) => ({ ...p, [id]: no })), []);
  const desmontar = useCallback(
    (id: string) =>
      setItens((p) => {
        const { [id]: _removido, ...resto } = p;
        return resto;
      }),
    [],
  );
  const valor = useMemo(() => ({ montar, desmontar }), [montar, desmontar]);
  return (
    <PortalContext.Provider value={valor}>
      {children}
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        {Object.entries(itens).map(([id, no]) => (
          <Fragment key={id}>{no}</Fragment>
        ))}
      </View>
    </PortalContext.Provider>
  );
}

/** Desenha os filhos na camada de cima (`PortalProvider`) em vez de no lugar onde foi escrito. */
export function Portal({ children }: { children: ReactNode }) {
  const id = useId();
  const ctx = useContext(PortalContext);
  useEffect(() => {
    ctx?.montar(id, children);
  });
  useEffect(() => () => ctx?.desmontar(id), [ctx, id]);
  return null;
}
