import { mensagemErroAuth } from '@evo/core';
import type { Session, User } from '@supabase/supabase-js';

import type { EvoClient } from './client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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
  signOut: () => Promise<void>;
  resetPassword: (email: string, redirectTo: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  /** Entra com os tokens que vêm no link do e-mail (recuperação de senha no app). */
  setSessionFromLink: (accessToken: string, refreshToken: string) => Promise<void>;
}

const AuthContext = createContext<AuthApi | null>(null);

export function AuthProvider({ client, children }: { client: EvoClient; children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let ativo = true;
    void client.auth.getSession().then(({ data }) => {
      if (!ativo) return;
      setSession(data.session);
      setReady(true);
    });
    const { data } = client.auth.onAuthStateChange((_evento, nova) => {
      setSession(nova);
      setReady(true);
    });
    return () => {
      ativo = false;
      data.subscription.unsubscribe();
    };
  }, [client]);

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
    await client.auth.signOut();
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
      resetPassword,
      updatePassword,
      setSessionFromLink,
    }),
    [ready, session, signIn, signUp, signOut, resetPassword, updatePassword, setSessionFromLink],
  );

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthApi {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
  return ctx;
}
