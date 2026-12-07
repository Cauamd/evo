import type { Href, useRouter } from 'expo-router';

/** Volta uma tela; aberta por link direto (sem histórico), vai para a rota de reserva. */
export function voltar(router: ReturnType<typeof useRouter>, reserva: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(reserva);
}
