import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildSalePayload } from '@evo/core';
import { invalidateAfterSale, isNetworkError, sendSale, useCompany, useWorkingUnitId, type NewSale } from '@evo/data';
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

/** Lê a fila do disco, aplica a mudança e grava de volta. Só deve rodar dentro da fila de operações. */
async function alterar(companyId: string, mudar: (fila: VendaPendente[]) => VendaPendente[]) {
  await gravar(companyId, mudar(await ler(companyId)));
}

type ResultadoEnvio =
  | { estado: 'enviada'; numero: number; avisos: string[] }
  | { estado: 'rede' }
  | { estado: 'ausente' }
  | { estado: 'erro'; erro: unknown };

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
  // A venda guarda a unidade de quando foi feita, mesmo se subir depois (F4 T4).
  const { unitId: unidadeAtual } = useWorkingUnitId();

  // Fila única de operações: registrar, sincronizar e descartar nunca rodam ao mesmo tempo.
  // Cada passo relê o AsyncStorage antes de gravar, então nenhuma cópia antiga apaga uma venda nova.
  const cadeia = useRef<Promise<unknown>>(Promise.resolve());
  const emSerie = useCallback(<T,>(op: () => Promise<T>): Promise<T> => {
    const r = cadeia.current.then(op);
    cadeia.current = r.catch(() => undefined);
    return r;
  }, []);
  const sincronizacao = useRef<Promise<void> | null>(null);

  const recarregar = useCallback(async () => {
    setPendentes(companyId ? await emSerie(() => ler(companyId)) : []);
  }, [companyId, emSerie]);

  /** Envia uma venda da fila (se ainda estiver nela). Roda dentro da fila de operações. */
  const enviarDaFila = useCallback(
    async (cid: string, id: string, modo: 'registrar' | 'sincronizar'): Promise<ResultadoEnvio> => {
      const v = (await ler(cid)).find((x) => x.sale.id === id);
      if (!v || (modo === 'sincronizar' && v.erro)) return { estado: 'ausente' };
      try {
        // A venda duplicada que volta do servidor (reenvio) também é confirmação.
        const r = await sendSale(client, cid, buildSalePayload(v.sale));
        await alterar(cid, (fila) => fila.filter((x) => x.sale.id !== id));
        return { estado: 'enviada', numero: r.number, avisos: r.warnings.map((w) => w.name) };
      } catch (e) {
        if (isNetworkError(e)) return { estado: 'rede' }; // sem internet: fica na fila e tenta mais tarde
        if (modo === 'registrar') {
          // Erro de regra: tira da fila e mostra na tela da venda, que ainda está aberta.
          await alterar(cid, (fila) => fila.filter((x) => x.sale.id !== id));
        } else {
          const msg = e instanceof Error ? e.message : 'Não deu para registrar';
          await alterar(cid, (fila) => fila.map((x) => (x.sale.id === id ? { ...x, erro: msg } : x)));
        }
        return { estado: 'erro', erro: e };
      }
    },
    [client],
  );

  const sincronizar = useCallback(async () => {
    if (!companyId) return;
    if (sincronizacao.current) return sincronizacao.current;
    const p = (async () => {
      setEnviando(true);
      let mudou = false;
      try {
        const ids = (await emSerie(() => ler(companyId))).filter((v) => !v.erro).map((v) => v.sale.id);
        for (const id of ids) {
          const r = await emSerie(() => enviarDaFila(companyId, id, 'sincronizar'));
          if (r.estado === 'enviada') mudou = true;
          if (r.estado === 'rede') break;
        }
        setPendentes(await emSerie(() => ler(companyId)));
        if (mudou) await invalidateAfterSale(queryClient, companyId);
      } finally {
        sincronizacao.current = null;
        setEnviando(false);
      }
    })();
    sincronizacao.current = p;
    return p;
  }, [companyId, emSerie, enviarDaFila, queryClient]);

  const registrar = useCallback<FilaCtx['registrar']>(
    async (venda) => {
      if (!companyId) throw new Error('Escolha uma empresa primeiro.');
      const v: VendaPendente = { ...venda, sale: { ...venda.sale, unitId: venda.sale.unitId ?? unidadeAtual } };
      await emSerie(() => alterar(companyId, (fila) => [...fila.filter((x) => x.sale.id !== v.sale.id), v]));
      const r = await emSerie(() => enviarDaFila(companyId, v.sale.id, 'registrar'));
      await recarregar();
      if (r.estado === 'enviada') {
        await invalidateAfterSale(queryClient, companyId);
        return { numero: r.numero, avisos: r.avisos };
      }
      if (r.estado === 'erro') throw r.erro;
      return { numero: null, avisos: [] };
    },
    [companyId, emSerie, enviarDaFila, queryClient, recarregar, unidadeAtual],
  );

  const descartar = useCallback(
    async (id: string) => {
      if (!companyId) return;
      await emSerie(() => alterar(companyId, (fila) => fila.filter((x) => x.sale.id !== id)));
      await recarregar();
    },
    [companyId, emSerie, recarregar],
  );

  // Ao abrir, ao voltar para o app e a cada 30 s enquanto houver pendência.
  useEffect(() => {
    let vivo = true;
    void (async () => {
      const fila = companyId ? await emSerie(() => ler(companyId)) : [];
      if (vivo) setPendentes(fila);
      await sincronizar();
    })();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void sincronizar());
    return () => {
      vivo = false;
      sub.remove();
    };
  }, [companyId, emSerie, sincronizar]);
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
