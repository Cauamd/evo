"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Cube } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Card, CardHeader, EmptyState } from "@/components/ui/primitives";
import { ToneProvider } from "@/components/ui/tone";
import { useAdminAccess } from "@/lib/admin";
import { cn } from "@/lib/format";
import { sessionIsValid, useAuth } from "@/lib/store/auth";
import { supabase } from "@/lib/supabase";

const NAV = [
  { href: "/admin", label: "Contas" },
  { href: "/admin/suporte", label: "Suporte" },
  { href: "/admin/registro", label: "Registro de acesso" },
];

/** /admin: só para a equipe do Evo (app_metadata.role = evo_admin) e sempre com segundo fator (TOTP). */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const session = useAuth((s) => s.session);
  const ready = useAuth((s) => s.ready);
  const logout = useAuth((s) => s.logout);
  const logado = ready && sessionIsValid(session);
  const access = useAdminAccess();

  useEffect(() => {
    if (ready && !sessionIsValid(session)) router.replace(`/login?voltar=${encodeURIComponent(pathname)}`);
  }, [ready, session, router, pathname]);

  useEffect(() => {
    document.title = "Admin · Evo";
  }, [pathname]);

  if (!logado || access.isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-base" role="status" aria-label="Carregando">
        <Cube size={44} className="animate-pulse" />
      </div>
    );
  }

  const estado = access.data?.state ?? "denied";

  return (
    <ToneProvider value="light">
      <div className="min-h-dvh bg-[#F6F6FB]">
        <header className="sticky top-0 z-20 border-b border-[var(--line-light)] bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
            <Link href="/admin" className="flex items-center gap-2">
              <Cube size={28} />
              <span className="t-h5 text-ink">Admin Evo</span>
            </Link>
            {estado === "ok" && (
              <nav aria-label="Admin" className="flex gap-1">
                {NAV.map((n) => {
                  const ativo = n.href === "/admin" ? pathname === "/admin" || pathname.startsWith("/admin/empresas") : pathname.startsWith(n.href);
                  return (
                    <Link key={n.href} href={n.href} aria-current={ativo ? "page" : undefined} className={cn("rounded-ctl px-3 py-1.5 text-[14px] transition-colors", ativo ? "bg-indigo/10 font-medium text-indigo" : "text-ink-soft hover:text-ink")}>
                      {n.label}
                    </Link>
                  );
                })}
              </nav>
            )}
            <div className="ml-auto">
              <Button
                variant="ghost"
                size="sm"
                icon={<LogOut className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => {
                  logout();
                  router.replace("/login");
                }}
              >
                Sair
              </Button>
            </div>
          </div>
        </header>
        <main id="conteudo" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          {estado === "denied" ? (
            <EmptyState illustration="box" title="Página não encontrada" description="Este endereço não existe ou você não tem acesso a ele." />
          ) : estado === "enroll" ? (
            <Cadastrar2FA onPronto={() => void access.refetch()} />
          ) : estado === "verify" ? (
            <Verificar2FA factorId={(access.data as { factorId: string }).factorId} onPronto={() => void access.refetch()} />
          ) : (
            children
          )}
        </main>
      </div>
    </ToneProvider>
  );
}

function CodigoForm({ onCodigo, carregando, rotulo }: { onCodigo: (c: string) => Promise<void>; carregando: boolean; rotulo: string }) {
  const [codigo, setCodigo] = useState("");
  return (
    <form
      className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        void onCodigo(codigo).then(() => setCodigo(""));
      }}
    >
      <Field label="Código de 6 números" htmlFor="totp" className="sm:w-56">
        <Input id="totp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="t-data tracking-[0.3em]" value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))} />
      </Field>
      <Button type="submit" variant="primary" loading={carregando} disabled={codigo.length !== 6}>
        {rotulo}
      </Button>
    </form>
  );
}

function Cadastrar2FA({ onPronto }: { onPronto: () => void }) {
  const qc = useQueryClient();
  const [fator, setFator] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [carregando, setCarregando] = useState(false);

  const comecar = async () => {
    setCarregando(true);
    try {
      // Cadastro abandonado deixa um fator não verificado; tira antes de criar outro.
      const { data: f } = await supabase.auth.mfa.listFactors();
      for (const x of f?.all ?? []) if (x.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: x.id });
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Admin Evo ${new Date().toISOString().slice(0, 10)}` });
      if (error) throw error;
      setFator({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    } catch {
      toast.error("Não deu para gerar o QR code agora. Tente de novo.");
    } finally {
      setCarregando(false);
    }
  };

  const verificar = async (code: string) => {
    if (!fator) return;
    setCarregando(true);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fator.id, code });
    setCarregando(false);
    if (error) {
      toast.error("Código não confere. Confira o horário do celular e tente o código novo.");
      return;
    }
    toast.success("Segundo fator ativado");
    await qc.invalidateQueries({ queryKey: ["admin"] });
    onPronto();
  };

  return (
    <Card className="mx-auto max-w-xl p-5 sm:p-6">
      <CardHeader icon={<ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Ative o segundo fator" subtitle="O painel do Evo só abre com o código de um app autenticador (Google Authenticator, 1Password, Authy…)." />
      {!fator ? (
        <Button variant="primary" className="mt-5" loading={carregando} onClick={() => void comecar()}>
          Gerar QR code
        </Button>
      ) : (
        <>
          <div className="mt-5 flex flex-col items-start gap-4 sm:flex-row">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fator.qr} alt="QR code para o app autenticador" className="h-44 w-44 rounded-ctl border border-[var(--line-light)] bg-white p-2" />
            <div className="text-[14px] text-ink-soft">
              <p>1. Abra o app autenticador e leia o QR code.</p>
              <p className="mt-2">Sem câmera? Digite a chave:</p>
              <p className="t-data mt-1 break-all rounded-ctl bg-indigo/[0.06] px-2 py-1 text-ink">{fator.secret}</p>
              <p className="mt-2">2. Digite o código que aparece no app.</p>
            </div>
          </div>
          <CodigoForm onCodigo={verificar} carregando={carregando} rotulo="Ativar" />
        </>
      )}
    </Card>
  );
}

function Verificar2FA({ factorId, onPronto }: { factorId: string; onPronto: () => void }) {
  const qc = useQueryClient();
  const [carregando, setCarregando] = useState(false);
  const verificar = async (code: string) => {
    setCarregando(true);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    setCarregando(false);
    if (error) {
      toast.error("Código não confere. Tente o código novo do app.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["admin"] });
    onPronto();
  };
  return (
    <Card className="mx-auto max-w-xl p-5 sm:p-6">
      <CardHeader icon={<KeyRound className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Confirme que é você" subtitle="Digite o código do seu app autenticador." />
      <CodigoForm onCodigo={verificar} carregando={carregando} rotulo="Entrar no painel" />
    </Card>
  );
}
