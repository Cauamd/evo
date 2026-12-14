import { Monitor } from 'lucide-react-native';

import { Page } from '@/ui/casca/Page';
import { Vazio } from '@/ui/evo';

/** Telas de ajuste do Deluxe que só existem na web (ADR 0029): no app, só o aviso. */
export function AbraNoComputador({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <Page titulo={titulo} voltar>
      <Vazio icone={Monitor} titulo="Abra no computador" texto={texto} />
    </Page>
  );
}
