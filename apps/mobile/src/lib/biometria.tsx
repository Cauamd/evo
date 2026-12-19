import { useAuth } from '@evo/data';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Image, Platform, View } from 'react-native';

import { Botao, Texto } from '@/ui/evo';

const CHAVE = 'evo.biometria';
const CHAVE_TEMPO = 'evo.biometria.tempo';
const cubo = require('../../assets/images/cubo.png') as number;

export const TEMPOS_BLOQUEIO = [
  { ms: 0, rotulo: 'Na hora' },
  { ms: 60_000, rotulo: '1 min' },
  { ms: 5 * 60_000, rotulo: '5 min' },
  { ms: 15 * 60_000, rotulo: '15 min' },
] as const;

interface Estado {
  /** O aparelho tem leitor de digital ou rosto (mesmo sem nada cadastrado). */
  suportada: boolean;
  /** O aparelho tem digital/rosto cadastrados. */
  disponivel: boolean;
  ativada: boolean;
  definir: (ligar: boolean) => Promise<boolean>;
  /** Quanto tempo fora do app até travar, em milissegundos. */
  tempo: number;
  definirTempo: (ms: number) => Promise<void>;
}

const Ctx = createContext<Estado>({ suportada: false, disponivel: false, ativada: false, definir: async () => false, tempo: 60_000, definirTempo: async () => undefined });
export const useBiometria = () => useContext(Ctx);

const pedir = async (motivo: string) => (await LocalAuthentication.authenticateAsync({ promptMessage: motivo, cancelLabel: 'Cancelar' })).success;

/**
 * Bloqueio opcional por digital/rosto. Ligado, o app pede a biometria ao abrir e ao voltar do segundo plano
 * depois do tempo escolhido. Na web não faz nada.
 */
export function BiometriaProvider({ children }: { children: ReactNode }) {
  const nativo = Platform.OS !== 'web';
  const { signOut } = useAuth();
  const [suportada, setSuportada] = useState(false);
  const [disponivel, setDisponivel] = useState(false);
  const [ativada, setAtivada] = useState(false);
  const [bloqueado, setBloqueado] = useState(false);
  const [tempo, setTempo] = useState(60_000);
  const [pronto, setPronto] = useState(!nativo);
  const saiuEm = useRef<number | null>(null);

  useEffect(() => {
    if (!nativo) return;
    void (async () => {
      try {
        const hardware = await LocalAuthentication.hasHardwareAsync();
        const ok = hardware && (await LocalAuthentication.isEnrolledAsync());
        setSuportada(hardware);
        setDisponivel(ok);
        const salvo = await SecureStore.getItemAsync(CHAVE_TEMPO);
        if (salvo !== null && TEMPOS_BLOQUEIO.some((t) => String(t.ms) === salvo)) setTempo(Number(salvo));
        const ligada = ok && (await SecureStore.getItemAsync(CHAVE)) === '1';
        setAtivada(ligada);
        setBloqueado(ligada);
      } finally {
        // Falha ao ler o aparelho não pode deixar o app em branco.
        setPronto(true);
      }
    })().catch(() => undefined);
  }, [nativo]);

  useEffect(() => {
    if (!ativada) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') saiuEm.current = Date.now();
      if (s === 'active' && saiuEm.current !== null) {
        if (Date.now() - saiuEm.current >= tempo) setBloqueado(true);
        saiuEm.current = null;
      }
    });
    return () => sub.remove();
  }, [ativada, tempo]);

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
    if (!(await pedir(ligar ? 'Confirme para ligar o bloqueio' : 'Confirme para desligar o bloqueio'))) return false;
    if (ligar) await SecureStore.setItemAsync(CHAVE, '1');
    else await SecureStore.deleteItemAsync(CHAVE);
    setAtivada(ligar);
    return true;
  }, []);
  const definirTempo = useCallback(async (ms: number) => {
    setTempo(ms);
    await SecureStore.setItemAsync(CHAVE_TEMPO, String(ms));
  }, []);

  // Sair da conta encerra a sessão: quem entrar de novo já digitou a senha.
  const outraConta = async () => {
    await SecureStore.deleteItemAsync(CHAVE);
    setAtivada(false);
    await signOut();
    setBloqueado(false);
  };

  const valor = useMemo(() => ({ suportada, disponivel, ativada, definir, tempo, definirTempo }), [suportada, disponivel, ativada, definir, tempo, definirTempo]);
  if (!pronto) return null;
  return (
    <Ctx.Provider value={valor}>
      {children}
      {bloqueado ? (
        <View accessibilityViewIsModal className="absolute inset-0 justify-center bg-base px-6">
          <View className="rounded-[24px] border border-line bg-surface-1 p-6">
            <Image source={cubo} accessibilityElementsHidden style={{ width: 52, height: 52 }} resizeMode="contain" />
            <Texto v="h2" cor="lavClara" accessibilityRole="header" className="mt-6">
              Evo bloqueado.{' '}
              <Texto v="h2" cor="lavSuave">
                Confirme que é você.
              </Texto>
            </Texto>
            <View className="mt-8 gap-2">
              <Botao titulo="Desbloquear" tamanho="lg" cheio onPress={() => void desbloquear()} />
              <Botao titulo="Entrar com a senha ou outra conta" variante="escuro" cheio onPress={() => void outraConta()} />
            </View>
          </View>
        </View>
      ) : null}
    </Ctx.Provider>
  );
}
