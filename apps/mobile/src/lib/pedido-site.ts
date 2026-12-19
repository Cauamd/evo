import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import { PEDIDO_SITE_VAZIO, type PedidoSite } from './vitrine';

type Guardado = PedidoSite & { pedidoEm?: string };
const chave = (empresa: string) => `evo:pedido-site:${empresa}`;

/**
 * Rascunho do pedido da página do negócio. A Evo monta a página pelo WhatsApp (ADR 0035): aqui fica só o que
 * já foi respondido, neste aparelho e separado por empresa. Nada disso vai para o servidor.
 */
export function usePedidoSite(empresa: string | null) {
  const [estado, setEstado] = useState<{ empresa: string | null; pedido: Guardado } | null>(null);
  useEffect(() => {
    let vale = true;
    if (!empresa) return;
    AsyncStorage.getItem(chave(empresa))
      .then((t) => ({ ...PEDIDO_SITE_VAZIO, ...((t ? JSON.parse(t) : {}) as Partial<Guardado>) }))
      .catch(() => ({ ...PEDIDO_SITE_VAZIO }))
      .then((pedido) => vale && setEstado({ empresa, pedido }));
    return () => {
      vale = false;
    };
  }, [empresa]);
  const pronto = !!empresa && estado?.empresa === empresa;
  const pedido: Guardado = pronto ? estado.pedido : PEDIDO_SITE_VAZIO;
  const mudar = (p: Partial<Guardado>) => {
    if (!empresa || !pronto) return;
    const novo = { ...pedido, ...p };
    setEstado({ empresa, pedido: novo });
    void AsyncStorage.setItem(chave(empresa), JSON.stringify(novo)).catch(() => undefined);
  };
  return { pronto, pedido, mudar };
}
