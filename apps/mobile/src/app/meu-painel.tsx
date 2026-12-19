import { useWindowDimensions, View } from 'react-native';

import { Page } from '@/ui/casca/Page';
import { MeuPainel } from '@/ui/inicio/MeuPainel';

/** Painel do funcionário em tela própria (o mesmo bloco do Início). */
export default function TelaMeuPainel() {
  const { width } = useWindowDimensions();
  return (
    <Page titulo="Meu painel" voltar>
      <View>
        <MeuPainel largura={Math.round((width - 32) * 0.85)} />
      </View>
    </Page>
  );
}
