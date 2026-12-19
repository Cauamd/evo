import { Redirect } from 'expo-router';

import { rota } from '@/lib/ir';

/** Endereço antigo (avisos e atalhos): os lembretes agora são uma aba de Cobranças. */
export default function Lembretes() {
  return <Redirect href={rota('/cobrancas?aba=lembretes')} />;
}
