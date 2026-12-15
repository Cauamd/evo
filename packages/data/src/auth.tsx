import { isSessionError, mensagemErroAuth } from '@evo/core';
import type { Session, User } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';

import type { EvoClient } from './client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export class AuthError extends Error {}

function falhar(erro: unknown): never {
  throw new AuthError(
    mensagemErroAuth(erro as { message?: string; code?: string; status?: number }),
  );
}

export interface SignUpInput {
  name: string;
  business: string;
  phone: string;
  email: string;
  password: string;
}

export interface AuthApi {
  /** false até saber se há sessão guardada no aparelho. */
  ready: boolean;
  session: Session | null;
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  /** Devolve false quando a conta exige confirmar o e-mail antes de entrar. */
  signUp: (input: SignUpInput, redirectTo: string) => Promise<boolean>;
  /** Sai só deste aparelho: os outros aparelhos continuam conectados. */
  signOut: () => Promise<void>;
  /** true quando a sessão terminou sem a pessoa sair (revogada em outro lugar ou vencida). */
  sessionEnded: boolean;
  /** Confere com o servidor se a sessão ainda vale; se não vale, sai deste aparelho. */
  checkSession: () => Promise<void>;
  resetPassword: (email: string, redirectTo: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  /** Meu perfil (F4 T13): nome e WhatsApp. */
  updateProfile: (v: { name: string; phone: string }) => Promise<void>;
  /** Confere a senha atual e troca pela nova. */
  changePassword: (current: string, next: string) => Promise<void>;
  /** Entra com os tokens que vêm no link do e-mail (recuperação de senha no app). */
  setSessionFromLink: (accessToken: string, refreshToken: string) => Promise<void>;
}

const AuthContext = createContext<AuthApi | null>(null);

export function AuthProvider({
  client,
  children,
  subscribeForeground,
}: {
  client: EvoClient;
  children: ReactNode;
  /** Avisa quando o app ou a aba volta para a frente (AppState no app, visibilitychange na web). */
  subscribeForeground?: (cb: () => void) => () => void;
}) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const saindo = useRef(false);
  const conferindo = useRef(false);

  /** Sessão acabou sem a pessoa pedir: sai só deste aparelho e mostra o aviso no login. */
  const encerrar = useCallback(async () => {
    setSessionEnded(true);
    saindo.current = true;
    try {
      await client.auth.signOut({ scope: 'local' });
    } finally {
      saindo.current = false;
    }
  }, [client]);

  const checkSession = useCallback(async () => {
    if (conferindo.current) return;
    conferindo.current = true;
    try {
      // getSession renova o token vencido; se a renovação for recusada, a sessão acabou.
      const atual = await client.auth.getSession();
      if (atual.error) {
        if (isSessionError(atual.error)) await encerrar();
        return;
      }
      if (!atual.data.session) return;
      const { error } = await client.auth.getUser();
      if (error && isSessionError(error)) return void (await encerrar());
      // Token renovado: as consultas que falharam por token vencido carregam de novo.
      if (!error) void queryClient.invalidateQueries({ predicate: (q) => isSessionError(q.state.error) });
    } finally {
      conferindo.current = false;
    }
  }, [client, encerrar, queryClient]);

  useEffect(() => {
    let ativo = true;
    void client.auth.getSession().then(({ data, error }) => {
      if (!ativo) return;
      setSession(data.session);
      setReady(true);
      if (error && isSessionError(error)) setSessionEnded(true);
    });
    const { data } = client.auth.onAuthStateChange((evento, nova) => {
      if (evento === 'SIGNED_IN') setSessionEnded(false);
      if (evento === 'SIGNED_OUT') {
        // Saída que a pessoa não pediu (sessão revogada ou renovação recusada).
        if (!saindo.current) setSessionEnded(true);
        queryClient.clear();
      }
      setSession(nova);
      setReady(true);
    });
    return () => {
      ativo = false;
      data.subscription.unsubscribe();
    };
  }, [client, queryClient]);

  // Ao abrir, confere uma vez com o servidor (sem internet, nada acontece).
  const temSessao = !!session;
  useEffect(() => {
    if (ready && temSessao) void checkSession();
  }, [ready, temSessao, checkSession]);

  // Ao voltar para a frente, confere de novo.
  useEffect(() => subscribeForeground?.(() => void checkSession()), [subscribeForeground, checkSession]);

  // Consulta ou gravação recusada por sessão: confere em vez de deixar a tela carregando.
  useEffect(() => {
    const aoErrar = (erro: unknown) => {
      if (isSessionError(erro)) void checkSession();
    };
    const q = queryClient.getQueryCache().subscribe((ev) => {
      if (ev.type === 'updated' && ev.action.type === 'error') aoErrar(ev.action.error);
    });
    const m = queryClient.getMutationCache().subscribe((ev) => {
      if (ev.type === 'updated' && ev.action.type === 'error') aoErrar(ev.action.error);
    });
    return () => {
      q();
      m();
    };
  }, [queryClient, checkSession]);

  const signIn = useCallback<AuthApi['signIn']>(
    async (email, password) => {
      const { error } = await client.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) falhar(error);
    },
    [client],
  );

  const signUp = useCallback<AuthApi['signUp']>(
    async (input, redirectTo) => {
      const { data, error } = await client.auth.signUp({
        email: input.email.trim().toLowerCase(),
        password: input.password,
        options: {
          // O cadastro só envia depois de marcar "li e aceito" (signupSchema), então este é o momento do aceite.
          data: { name: input.name, business: input.business, phone: input.phone, terms_accepted_at: new Date().toISOString() },
          emailRedirectTo: redirectTo,
        },
      });
      if (error) falhar(error);
      if (data.user && data.user.identities?.length === 0) {
        throw new AuthError('Esse e-mail já tem conta. Entre com ele ou use outro.');
      }
      return !!data.session;
    },
    [client],
  );

  const signOut = useCallback(async () => {
    saindo.current = true;
    try {
      // Só este aparelho: sair no celular não derruba a web (e vice-versa).
      await client.auth.signOut({ scope: 'local' });
    } finally {
      saindo.current = false;
    }
    setSessionEnded(false);
  }, [client]);

  const resetPassword = useCallback<AuthApi['resetPassword']>(
    async (email, redirectTo) => {
      const { error } = await client.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo,
      });
      if (error) falhar(error);
    },
    [client],
  );

  const updatePassword = useCallback<AuthApi['updatePassword']>(
    async (password) => {
      const { error } = await client.auth.updateUser({ password });
      if (error) falhar(error);
    },
    [client],
  );

  const updateProfile = useCallback<AuthApi['updateProfile']>(
    async ({ name, phone }) => {
      const { error } = await client.auth.updateUser({ data: { name: name.trim(), phone: phone.replace(/\D/g, '') } });
      if (error) falhar(error);
    },
    [client],
  );

  const changePassword = useCallback<AuthApi['changePassword']>(
    async (current, next) => {
      const email = session?.user.email;
      if (!email) throw new AuthError('Entre de novo para trocar a senha.');
      const conf = await client.auth.signInWithPassword({ email, password: current });
      if (conf.error) throw new AuthError('A senha atual não confere.');
      const { error } = await client.auth.updateUser({ password: next });
      if (error) falhar(error);
    },
    [client, session],
  );

  const setSessionFromLink = useCallback<AuthApi['setSessionFromLink']>(
    async (accessToken, refreshToken) => {
      const { error } = await client.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (error) falhar(error);
    },
    [client],
  );

  const api = useMemo<AuthApi>(
    () => ({
      ready,
      session,
      user: session?.user ?? null,
      signIn,
      signUp,
      signOut,
      sessionEnded,
      checkSession,
      resetPassword,
      updatePassword,
      updateProfile,
      changePassword,
      setSessionFromLink,
    }),
    [ready, session, signIn, signUp, signOut, sessionEnded, checkSession, resetPassword, updatePassword, updateProfile, changePassword, setSessionFromLink],
  );

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
  return ctx;
}
