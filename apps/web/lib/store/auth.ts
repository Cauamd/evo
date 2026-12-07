"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { delay } from "./db";

export interface Session {
  name: string;
  business: string;
  email: string;
  phone: string;
  ephemeral: boolean; // "Lembrar de mim" desmarcado: some ao fechar o navegador
  createdAt: string;
}

interface Account {
  name: string;
  business: string;
  email: string;
  phone: string;
  password: string; // só front: em produção isso fica no servidor, nunca no navegador
}

export const DEMO = { email: "demo@evo.com.br", password: "evo12345", name: "Cauã Delarco", business: "Delarco Embalagens", phone: "(14) 99112-1573" };

interface AuthState {
  session: Session | null;
  accounts: Account[];
  login: (email: string, password: string, remember: boolean) => Promise<Session>;
  signup: (a: Account) => Promise<Session>;
  updateProfile: (patch: Partial<Pick<Session, "name" | "business" | "phone" | "email">>) => void;
  logout: () => void;
}

export class AuthError extends Error {}

const TAB_KEY = "evo-tab";

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      session: null,
      accounts: [],
      async login(email, password, remember) {
        await delay(900);
        const e = email.trim().toLowerCase();
        const acc =
          e === DEMO.email && password === DEMO.password
            ? DEMO
            : get().accounts.find((a) => a.email === e && a.password === password);
        if (!acc) {
          const exists = e === DEMO.email || get().accounts.some((a) => a.email === e);
          throw new AuthError(
            exists ? "Senha incorreta. Confira e tente de novo, ou use “Esqueci a senha”." : "Não achamos uma conta com esse e-mail. Confira ou crie sua conta.",
          );
        }
        const session: Session = {
          name: acc.name,
          business: acc.business,
          email: acc.email,
          phone: acc.phone,
          ephemeral: !remember,
          createdAt: new Date().toISOString(),
        };
        sessionStorage.setItem(TAB_KEY, "1");
        set({ session });
        return session;
      },
      async signup(a) {
        await delay(900);
        const email = a.email.trim().toLowerCase();
        if (email === DEMO.email || get().accounts.some((x) => x.email === email)) {
          throw new AuthError("Esse e-mail já tem conta. Entre com ele ou use outro.");
        }
        const account = { ...a, email };
        const session: Session = {
          name: a.name,
          business: a.business,
          email,
          phone: a.phone,
          ephemeral: false,
          createdAt: new Date().toISOString(),
        };
        sessionStorage.setItem(TAB_KEY, "1");
        set((s) => ({ accounts: [...s.accounts, account], session }));
        return session;
      },
      updateProfile(patch) {
        const s = get().session;
        if (!s) return;
        set({
          session: { ...s, ...patch },
          accounts: get().accounts.map((a) => (a.email === s.email ? { ...a, ...patch } : a)),
        });
      },
      logout() {
        sessionStorage.removeItem(TAB_KEY);
        set({ session: null });
      },
    }),
    { name: "evo-auth", storage: createJSONStorage(() => localStorage) },
  ),
);

/** Sessão sem "lembrar de mim" só vale enquanto o navegador estiver aberto */
export function sessionIsValid(s: Session | null) {
  if (!s) return false;
  if (s.ephemeral && typeof window !== "undefined" && !sessionStorage.getItem(TAB_KEY)) return false;
  return true;
}
