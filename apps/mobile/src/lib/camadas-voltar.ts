import { useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';

/**
 * Camada do botão voltar do Android. Enquanto `ativa`, o voltar chama `aoVoltar` em vez de sair da tela.
 * O React Native chama primeiro o último que se registrou, então a folha aberta por último fecha primeiro,
 * depois a anterior, e só então o voltar normal da navegação.
 */
export function useCamadaVoltar(ativa: boolean, aoVoltar: () => void) {
  const atual = useRef(aoVoltar);
  useEffect(() => {
    atual.current = aoVoltar;
  });
  useEffect(() => {
    if (!ativa) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      atual.current();
      return true;
    });
    return () => sub.remove();
  }, [ativa]);
}
