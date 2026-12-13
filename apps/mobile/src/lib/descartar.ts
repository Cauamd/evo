import { usePreventRemove } from 'expo-router';
import { Alert } from 'react-native';

/**
 * Formulário com algo digitado: voltar (seta, gesto ou botão do Android) pergunta antes de perder o que foi digitado.
 * Sem nada digitado, volta direto. Devolve `liberar`, para chamar logo antes de sair da tela depois de salvar.
 */
export function useDescartar(sujo: boolean, pergunta = 'Descartar o que você digitou?'): () => void {
  return usePreventRemove(sujo, ({ repeat }) => {
    Alert.alert(pergunta, 'O que foi digitado aqui não fica salvo.', [
      { text: 'Continuar editando', style: 'cancel' },
      { text: 'Descartar', style: 'destructive', onPress: repeat },
    ]);
  });
}
