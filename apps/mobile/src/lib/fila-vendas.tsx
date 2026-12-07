import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildSalePayload } from '@evo/core';
import { invalidateAfterSale, isNetworkError, sendSale, useCompany, type NewSale } from '@evo/data';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

/**
 * Fila de vendas feitas sem internet (ADR 0008). Cada venda já nasce com o id gerado no aparelho,
 * que é a chave de idempotência do create_sale: reenviar a mesma venda nunca duplica.
 * A fila é por empresa e fica no AsyncStorage até o servidor confirmar.
 */
export interface VendaPendente {
  sale: NewSale & { soldAt: string };
  totalCents: number;
  resumo: string;
  /** Erro de regra (ex.: sem estoque com bloqueio). Erro de rede não entra aqui: só tenta de novo. */
  erro?: string;
}

const chave = (companyId: string) => `evo.fila-vendas.${companyId}`;

async function ler(companyId: string): Promise<VendaPendente[]> {
  const raw = await AsyncStorage.getItem(chave(companyId));
  try {
    return raw ? (JSON.parse(raw) as VendaPendente[]) : [];
  } catch {
    return [];
  }
}

async function gravar(companyId: string, fila: VendaPendente[]) {
  if (fila.length) await AsyncStorage.setItem(chave(companyId), JSON.stringify(fila));
  else await AsyncStorage.removeItem(chave(companyId));
}

interface FilaCtx {
  pendentes: VendaPendente[];
  enviando: boolean;
  /** Guarda a venda e tenta enviar na hora. Devolve o número se o servidor já confirmou. */
  registrar: (v: VendaPendente) => Promise<{ numero: number | null; avisos: string[] }>;
  sincronizar: () => Promise<void>;
  descartar: (id: string) => Promise<void>;
}

const Ctx = createContext<FilaCtx | null>(null);

export function FilaVendasProvider({ children }: { children: ReactNode }) {
  const { client, active } = useCompany();
  const queryClient = useQueryClient();
  const companyId = active?.id ?? null;
  const [pendentes, setPendentes] = useState<VendaPendente[]>([]);
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);

  const recarregar = useCallback(async () => {
    setPendentes(companyId ? await ler(companyId) : []);
  }, [companyId]);

  const enviarUma = useCallback(
    async (v: VendaPendente) => {
      const r = await sendSale(client, companyId!, buildSalePayload(v.sale));
      return r;
    },
    [client, companyId],
  );

  const sincronizar = useCallback(async () => {
    if (!companyId || ocupado.current) return;
    ocupado.current = true;
    setEnviando(true);
    try {
      let fila = await ler(companyId);
      let mudou = false;
      for (const v of [...fila]) {
        if (v.erro) continue;
        try {
          await enviarUma(v);
          fila = fila.filter((x) => x.sale.id !== v.sale.id);
          mudou = true;
        } catch (e) {
          if (isNetworkError(e)) break; // sem internet: para e tenta mais tarde
          fila = fila.map((x) => (x.sale.id === v.sale.id ? { ...x, erro: e instanceof Error ? e.message : 'Não deu para registrar' } : x));
        }
        await gravar(companyId, fila);
      }
      setPendentes(fila);
      if (mudou) await invalidateAfterSale(queryClient, companyId);
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }, [companyId, enviarUma, queryClient]);

  const registrar = useCallback<FilaCtx['registrar']>(
    async (v) => {
      if (!companyId) throw new Error('Escolha uma empresa primeiro.');
      const fila = await ler(companyId);
      await gravar(companyId, [...fila.filter((x) => x.sale.id !== v.sale.id), v]);
      try {
        const r = await enviarUma(v);
        await gravar(
          companyId,
          (await ler(companyId)).filter((x) => x.sale.id !== v.sale.id),
        );
        await recarregar();
        await invalidateAfterSale(queryClient, companyId);
        return { numero: r.number, avisos: r.warnings.map((w) => w.name) };
      } catch (e) {
        if (isNetworkError(e)) {
          await recarregar();
          return { numero: null, avisos: [] };
        }
        // Erro de regra: tira da fila e mostra na tela da venda, que ainda está aberta.
        await gravar(
          companyId,
          (await ler(companyId)).filter((x) => x.sale.id !== v.sale.id),
        );
        await recarregar();
        throw e;
      }
    },
    [companyId, enviarUma, queryClient, recarregar],
  );

  const descartar = useCallback(
    async (id: string) => {
      if (!companyId) return;
      await gravar(
        companyId,
        (await ler(companyId)).filter((x) => x.sale.id !== id),
      );
      await recarregar();
    },
    [companyId, recarregar],
  );

  // Ao abrir, ao voltar para o app e a cada 30 s enquanto houver pendência.
  useEffect(() => {
    let vivo = true;
    void (async () => {
      const fila = companyId ? await ler(companyId) : [];
      if (vivo) setPendentes(fila);
      await sincronizar();
    })();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void sincronizar());
    return () => {
      vivo = false;
      sub.remove();
    };
  }, [companyId, sincronizar]);
  const temPendencia = pendentes.some((p) => !p.erro);
  useEffect(() => {
    if (!temPendencia) return;
    const t = setInterval(() => void sincronizar(), 30_000);
    return () => clearInterval(t);
  }, [temPendencia, sincronizar]);

  return <Ctx.Provider value={{ pendentes, enviando, registrar, sincronizar, descartar }}>{children}</Ctx.Provider>;
}

export function useFilaVendas() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useFilaVendas fora do FilaVendasProvider');
  return c;
}

/** Copia do catálogo e dos clientes para vender sem internet (só o necessário para a venda). */
export const cacheOffline = {
  async salvar<T>(companyId: string, nome: string, dados: T) {
    await AsyncStorage.setItem(`evo.cache.${nome}.${companyId}`, JSON.stringify(dados));
  },
  async ler<T>(companyId: string, nome: string): Promise<T | null> {
    const raw = await AsyncStorage.getItem(`evo.cache.${nome}.${companyId}`);
    try {
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },
};

/** id da venda gerado no aparelho (chave de idempotência). */
export function novoIdVenda(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  // RFC 4122 v4 com Math.random: suficiente como chave única por aparelho.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
