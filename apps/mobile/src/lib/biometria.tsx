import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Platform, View } from 'react-native';

import { Botao, Texto } from '@/ui/evo';

const CHAVE = 'evo.biometria';

interface Estado {
  /** O aparelho tem digital/rosto cadastrados. */
  disponivel: boolean;
  ativada: boolean;
  definir: (ligar: boolean) => Promise<boolean>;
}

const Ctx = createContext<Estado>({ disponivel: false, ativada: false, definir: async () => false });
export const useBiometria = () => useContext(Ctx);

const pedir = async (motivo: string) => (await LocalAuthentication.authenticateAsync({ promptMessage: motivo, cancelLabel: 'Cancelar' })).success;

/**
 * Bloqueio opcional por digital/rosto. Ligado, o app pede a biometria ao abrir e ao voltar do segundo plano
 * depois de 30 segundos. Na web não faz nada.
 */
export function BiometriaProvider({ children }: { children: ReactNode }) {
  const nativo = Platform.OS !== 'web';
  const [disponivel, setDisponivel] = useState(false);
  const [ativada, setAtivada] = useState(false);
  const [bloqueado, setBloqueado] = useState(false);
  const [pronto, setPronto] = useState(!nativo);
  const [saiuEm, setSaiuEm] = useState<number | null>(null);

  useEffect(() => {
    if (!nativo) return;
    void (async () => {
      const ok = (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
      setDisponivel(ok);
      const ligada = ok && (await SecureStore.getItemAsync(CHAVE)) === '1';
      setAtivada(ligada);
      setBloqueado(ligada);
      setPronto(true);
    })();
  }, [nativo]);

  useEffect(() => {
    if (!ativada) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') setSaiuEm(Date.now());
      if (s === 'active' && saiuEm && Date.now() - saiuEm > 30_000) setBloqueado(true);
    });
    return () => sub.remove();
  }, [ativada, saiuEm]);

  const desbloquear = useCallback(async () => {
    if (await pedir('Entrar no Evo')) setBloqueado(false);
  }, []);

  useEffect(() => {
    if (!bloqueado) return;
    let vivo = true;
    void pedir('Entrar no Evo').then((ok) => {
      if (vivo && ok) setBloqueado(false);
    });
    return () => {
      vivo = false;
    };
  }, [bloqueado]);

  const definir = useCallback(async (ligar: boolean) => {
    if (ligar) {
      if (!(await pedir('Confirme para ligar o bloqueio'))) return false;
      await SecureStore.setItemAsync(CHAVE, '1');
    } else {
      await SecureStore.deleteItemAsync(CHAVE);
    }
    setAtivada(ligar);
    return true;
  }, []);

  const valor = useMemo(() => ({ disponivel, ativada, definir }), [disponivel, ativada, definir]);
  if (!pronto) return null;
  return (
    <Ctx.Provider value={valor}>
      {children}
      {bloqueado ? (
        <View accessibilityViewIsModal className="absolute inset-0 items-center justify-center gap-4 bg-base px-8">
          <Texto v="h2" cor="lavClara">
            Evo bloqueado
          </Texto>
          <Texto v="corpo" cor="lavSuave" style={{ textAlign: 'center' }}>
            Use sua digital ou rosto para continuar.
          </Texto>
          <Botao titulo="Desbloquear" tamanho="lg" onPress={() => void desbloquear()} />
        </View>
      ) : null}
    </Ctx.Provider>
  );
}
