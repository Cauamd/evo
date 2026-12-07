"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Compass, Database, ListChecks, LogOut, RotateCcw, Sparkle, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/store/auth";
import { useUI } from "@/lib/store/ui";
import { db } from "@/lib/store/db";
import { PLAN_LABEL, modulesForPlan } from "@/lib/plans";
import { maskPhone, onlyDigits, cn } from "@/lib/format";
import type { PlanId } from "@/lib/types";
import { NAV } from "@/lib/nav";
import { TeamCard } from "@/components/features/team/TeamCard";
import { ListsManager } from "@/components/features/settings/ListsManager";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Card, CardHeader, ConfirmDialog, PageHeader, SectionTag, Stagger, StaggerItem } from "@/components/ui/primitives";

const PLAN_IDS: PlanId[] = ["teste", "essencial", "pro", "completo"];

function Profile() {
  const session = useAuth((s) => s.session)!;
  const updateProfile = useAuth((s) => s.updateProfile);
  const [v, setV] = useState({ name: session.name, business: session.business, email: session.email, phone: session.phone });
  const [err, setErr] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (v.name.trim().length < 3) er.name = "Digite seu nome completo";
    if (v.business.trim().length < 2) er.business = "Digite o nome do negócio";
    if (!/^\S+@\S+\.\S+$/.test(v.email)) er.email = "Esse e-mail parece incompleto";
    if (v.phone && onlyDigits(v.phone).length < 10) er.phone = "Telefone com DDD";
    setErr(er);
    if (Object.keys(er).length) return;
    setSaving(true);
    await new Promise((r) => setTimeout(r, 400));
    updateProfile({ ...v, name: v.name.trim(), business: v.business.trim() });
    setSaving(false);
    toast.success("Dados salvos");
  };
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<User className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Perfil e empresa" subtitle="Aparecem na saudação e nos relatórios." />
      <form onSubmit={save} className="mt-5 grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Seu nome" htmlFor="cfg-name" error={err.name}>
          <Input id="cfg-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} invalid={!!err.name} />
        </Field>
        <Field label="Nome do negócio" htmlFor="cfg-biz" error={err.business}>
          <Input id="cfg-biz" value={v.business} onChange={(e) => setV({ ...v, business: e.target.value })} invalid={!!err.business} />
        </Field>
        <Field label="E-mail" htmlFor="cfg-email" error={err.email}>
          <Input id="cfg-email" type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} invalid={!!err.email} />
        </Field>
        <Field label="WhatsApp" htmlFor="cfg-phone" error={err.phone}>
          <Input id="cfg-phone" type="tel" className="t-data" value={v.phone} onChange={(e) => setV({ ...v, phone: maskPhone(e.target.value) })} invalid={!!err.phone} />
        </Field>
        <div className="sm:col-span-2 flex justify-end">
          <Button type="submit" variant="primary" loading={saving}>
            Salvar
          </Button>
        </div>
      </form>
    </Card>
  );
}

function PlanSwitcher() {
  const plan = useUI((s) => s.plan);
  const setPlan = useUI((s) => s.setPlan);
  const allowed = modulesForPlan(plan);
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<Sparkle className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Plano (demonstração)" subtitle="Só no front: troque para ver os módulos liberando e travando na barra lateral." />
      <div role="radiogroup" aria-label="Plano de demonstração" className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PLAN_IDS.map((p) => (
          <button
            key={p}
            role="radio"
            aria-checked={plan === p}
            onClick={() => {
              setPlan(p);
              toast(`Plano trocado para ${PLAN_LABEL[p]}`);
            }}
            className={cn(
              "relative h-11 rounded-ctl border text-[14px] font-medium transition-colors",
              plan === p ? "border-ink text-lav-clara" : "border-[var(--line-light)] bg-white text-ink hover:border-[var(--line-light-hover)]",
            )}
          >
            {plan === p && <motion.span layoutId="plan-switch" className="absolute inset-0 rounded-[9px] bg-ink" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span className="relative">{PLAN_LABEL[p]}</span>
          </button>
        ))}
      </div>
      <p className="t-caption mt-4 text-ink-soft">
        Liberados agora: <span className="text-ink">{NAV.filter((n) => allowed.includes(n.module)).map((n) => n.label).join(", ")}</span>.
      </p>
    </Card>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const set = useUI((s) => s.set);
  const logout = useAuth((s) => s.logout);
  const [confirm, setConfirm] = useState<null | "sample" | "empty">(null);

  return (
    <Stagger className="space-y-5">
      <StaggerItem>
        <PageHeader tag={<SectionTag>Configurações</SectionTag>} first="Configurações." second="Sua conta, seu plano e seus dados." />
      </StaggerItem>
      <div className="grid gap-5 xl:grid-cols-2">
        <StaggerItem>
          <Profile />
        </StaggerItem>
        <StaggerItem className="space-y-5">
          <PlanSwitcher />
          <Card className="p-5 sm:p-6">
            <CardHeader icon={<Compass className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Ajuda" subtitle="Reveja o passo a passo quando quiser." />
            <div className="mt-5 flex flex-wrap gap-2">
              <Button
                variant="secondary"
                icon={<Compass className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => {
                  set({ tourOpen: true });
                  router.push("/dashboard");
                }}
              >
                Rever tour de boas-vindas
              </Button>
              <Button
                variant="secondary"
                icon={<ListChecks className="h-4 w-4" strokeWidth={1.75} />}
                onClick={() => {
                  set({ checklistHidden: false, checklistCollapsed: false });
                  toast("Primeiros passos de volta no Dashboard");
                }}
              >
                Mostrar primeiros passos
              </Button>
            </div>
            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[14px]">
              <dt>
                <kbd className="t-tag rounded-[6px] border border-indigo/20 px-1.5 py-0.5">Ctrl K</kbd>
              </dt>
              <dd className="text-ink-soft">Buscar e ações rápidas</dd>
              <dt>
                <kbd className="t-tag rounded-[6px] border border-indigo/20 px-1.5 py-0.5">[</kbd>
              </dt>
              <dd className="text-ink-soft">Recolher ou abrir o menu</dd>
              <dt>
                <kbd className="t-tag rounded-[6px] border border-indigo/20 px-1.5 py-0.5">Esc</kbd>
              </dt>
              <dd className="text-ink-soft">Fechar janelas</dd>
            </dl>
          </Card>
        </StaggerItem>
        <StaggerItem className="xl:col-span-2">
          <TeamCard />
        </StaggerItem>
        <StaggerItem className="xl:col-span-2">
          <ListsManager />
        </StaggerItem>
        <StaggerItem className="xl:col-span-2">
          <Card className="p-5 sm:p-6">
            <CardHeader icon={<Database className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Dados" subtitle="Tudo fica salvo neste navegador (localStorage)." />
            <div className="mt-5 flex flex-wrap gap-2">
              <Button variant="secondary" icon={<RotateCcw className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setConfirm("sample")}>
                Restaurar dados de exemplo
              </Button>
              <Button variant="secondary" icon={<Trash2 className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setConfirm("empty")} className="hover:border-erro-ink/50 hover:text-erro-ink">
                Começar do zero
              </Button>
              <Button
                variant="ghost"
                icon={<LogOut className="h-4 w-4" strokeWidth={1.75} />}
                className="sm:ml-auto"
                onClick={() => {
                  logout();
                  router.replace("/login");
                }}
              >
                Sair da conta
              </Button>
            </div>
          </Card>
        </StaggerItem>
      </div>

      <ConfirmDialog
        open={confirm === "sample"}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          db.resetToSample();
          toast.success("Dados de exemplo restaurados");
        }}
        title="Restaurar dados de exemplo?"
        description="Clientes, produtos, vendas, fornecedores, compras, categorias e formas de pagamento voltam para o exemplo."
        impact="Tudo o que você cadastrou ou mudou será substituído. Não dá para desfazer."
        confirmLabel="Restaurar exemplo"
      />
      <ConfirmDialog
        open={confirm === "empty"}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          db.resetToEmpty();
          set({ onboarding: { produto: false, cliente: false, venda: false, fornecedor: false }, checklistHidden: false, checklistCollapsed: false });
          toast.success("Tudo limpo. Comece pelo primeiro produto.");
        }}
        title="Começar do zero?"
        description="O sistema fica vazio, pronto para os seus dados de verdade."
        impact="Vai apagar todos os clientes, produtos, vendas, fornecedores e compras deste navegador. Não dá para desfazer."
        confirmLabel="Apagar tudo"
      />
    </Stagger>
  );
}
