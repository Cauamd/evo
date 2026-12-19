import { useRouter } from 'expo-router';
import { SearchX } from 'lucide-react-native';

import { Page } from '@/ui/casca/Page';
import { Botao, Vazio } from '@/ui/evo';

/** Endereço que não existe (link antigo ou digitado errado). */
export default function NaoEncontrada() {
  const router = useRouter();
  return (
    <Page titulo="Página não encontrada" voltar>
      <Vazio icone={SearchX} titulo="Essa tela não existe" texto="O link pode estar errado ou ter mudado de lugar. Seus dados continuam salvos." acao={<Botao titulo="Voltar ao início" onPress={() => router.replace('/')} />} />
    </Page>
  );
}
