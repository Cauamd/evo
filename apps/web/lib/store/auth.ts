"use client";

import type { Session as SupabaseSession, User } from "@supabase/supabase-js";
import { mensagemErroAuth } from "@evo/core";
import { create } from "zustand";
import { supabase } from "../supabase";

/** Dados do usuário que as telas usam (nome, negócio, contato). Vêm do Supabase Auth. */
export interface Session {
  name: string;
  business: string;
  email: string;
  phone: string;
  ephemeral: boolean;
  createdAt: string;
}

interface SignupInput {
  name: string;
  business: string;
  email: string;
  phone: string;
  password: string;
}

interface AuthState {
  session: Session | null;
  /** false até o Supabase responder se há sessão guardada; os guardas esperam isso. */
  ready: boolean;
  init: () => () => void;
  login: (email: string, password: string, remember: boolean) => Promise<Session>;
  /** Devolve null quando a conta exige confirmar o e-mail antes de entrar. */
  signup: (a: SignupInput) => Promise<Session | null>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  /** Salva nome e WhatsApp; o e-mail novo só vale depois do link de confirmação. Devolve true se pediu troca de e-mail. */
  updateProfile: (patch: Partial<Pick<Session, "name" | "business" | "phone" | "email">>) => Promise<boolean>;
  /** Confere a senha atual e troca pela nova. */
  changePassword: (current: string, next: string) => Promise<void>;
  logout: () => void;
}

export class AuthError extends Error {}

const TAB_KEY = "evo-tab";
const REMEMBER_KEY = "evo-remember";

function toSession(user: User | undefined | null): Session | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    name: text(meta.name) || (user.email ?? "").split("@")[0] || "",
    business: text(meta.business),
    email: user.email ?? "",
    phone: text(meta.phone),
    ephemeral: false,
    createdAt: user.created_at,
  };
}

function fail(error: unknown): never {
  throw new AuthError(mensagemErroAuth(error as { message?: string; code?: string; status?: number }));
}

export const useAuth = create<AuthState>()((set, get) => ({
  session: null,
  ready: false,

  init() {
    const apply = (s: SupabaseSession | null) => set({ session: toSession(s?.user), ready: true });

    void supabase.auth.getSession().then(async ({ data }) => {
      // "Lembrar de mim" desmarcado: a sessão só vale enquanto o navegador estiver aberto.
      const esquecer = localStorage.getItem(REMEMBER_KEY) === "0" && !sessionStorage.getItem(TAB_KEY);
      if (data.session && esquecer) {
        await supabase.auth.signOut({ scope: "local" });
        apply(null);
        return;
      }
      apply(data.session);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, s) => apply(s));
    return () => data.subscription.unsubscribe();
  },

  async login(email, password, remember) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) fail(error);
    localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0");
    sessionStorage.setItem(TAB_KEY, "1");
    const session = toSession(data.user)!;
    set({ session, ready: true });
    return session;
  },

  async signup(a) {
    const { data, error } = await supabase.auth.signUp({
      email: a.email.trim().toLowerCase(),
      password: a.password,
      options: {
        data: { name: a.name, business: a.business, phone: a.phone },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    if (error) fail(error);
    // E-mail já cadastrado com confirmação ligada: o Supabase responde sem erro e sem identidades.
    if (data.user && data.user.identities?.length === 0) {
      throw new AuthError("Esse e-mail já tem conta. Entre com ele ou use outro.");
    }
    if (!data.session) return null;
    localStorage.setItem(REMEMBER_KEY, "1");
    sessionStorage.setItem(TAB_KEY, "1");
    const session = toSession(data.user)!;
    set({ session, ready: true });
    return session;
  },

  async resetPassword(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/nova-senha`,
    });
    if (error) fail(error);
  },

  async updatePassword(password) {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) fail(error);
  },

  async updateProfile(patch) {
    const atual = get().session;
    if (!atual) return false;
    const { email, ...dados } = patch;
    const trocaEmail = !!email && email !== atual.email;
    const { error } = await supabase.auth.updateUser({ ...(trocaEmail ? { email } : {}), data: dados });
    if (error) fail(error);
    set({ session: { ...atual, ...dados } });
    return trocaEmail;
  },

  async changePassword(current, next) {
    const atual = get().session;
    if (!atual) throw new AuthError("Entre de novo para trocar a senha.");
    const conf = await supabase.auth.signInWithPassword({ email: atual.email, password: current });
    if (conf.error) throw new AuthError("A senha atual não confere.");
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) fail(error);
  },

  logout() {
    sessionStorage.removeItem(TAB_KEY);
    set({ session: null });
    void supabase.auth.signOut({ scope: "local" });
  },
}));

export function sessionIsValid(s: Session | null) {
  return !!s;
}
