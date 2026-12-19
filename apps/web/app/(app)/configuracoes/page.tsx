"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Compass, Download, FileSpreadsheet, History, ListChecks, LogOut, Rocket, User } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/store/auth";
import { useUI } from "@/lib/store/ui";
import { ModulesCard } from "@/components/features/team/ModulesCard";
import { TeamCard } from "@/components/features/team/TeamCard";
import { CategoriesManager } from "@/components/features/settings/CategoriesManager";
import { CompanyRulesCard } from "@/components/features/settings/CompanyRulesCard";
import { GatewayCard } from "@/components/features/settings/GatewayCard";
import { DataPrivacyCard } from "@/components/features/settings/DataPrivacyCard";
import { CompanyProfileCard } from "@/components/features/settings/CompanyProfileCard";
import { BusinessProfileCard } from "@/components/features/settings/BusinessProfileCard";
import { PlanFeaturesCard } from "@/components/features/settings/PlanFeaturesCard";
import { SecurityTab } from "@/components/features/settings/SecurityTab";
import { useModules, usePermissions } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, PageHeader, PageSkeleton, SectionTag, Stagger, StaggerItem, Tabs } from "@/components/ui/primitives";

/** Seus dados de acesso ficam em /perfil (F4 T13); aqui só o resumo. */
function Profile() {
  const session = useAuth((s) => s.session);
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<User className="h-[18px] w-[18px]" strokeWidth={1.75} />} title={session?.name ?? "Seu perfil"} subtitle={session?.email} />
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="secondary" href="/perfil">
          Editar meus dados e senha
        </Button>
      </div>
    </Card>
  );
}

type Aba = "geral" | "cobranca" | "seguranca";

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SettingsPageInner />
    </Suspense>
  );
}

function SettingsPageInner() {
  const router = useRouter();
  const params = useSearchParams();
  const set = useUI((s) => s.set);
  const logout = useAuth((s) => s.logout);
  const { isOwner } = usePermissions();
  const { has } = useModules();
  const pedida = params.get("aba");
  const aba: Aba = isOwner && (pedida === "seguranca" || pedida === "cobranca") ? pedida : "geral";

  return (
    <Stagger className="space-y-5">
      <StaggerItem>
        <PageHeader tag={<SectionTag>Configurações</SectionTag>} first="Configurações." second="Sua conta, seu plano e seus dados." />
      </StaggerItem>
      {isOwner && (
        <StaggerItem>
          <Tabs
            id="config-abas"
            value={aba}
            onChange={(v: Aba) => router.replace(v === "geral" ? "/configuracoes" : `/configuracoes?aba=${v}`)}
            items={[
              { value: "geral", label: "Geral" },
              { value: "cobranca", label: "Cobrança" },
              { value: "seguranca", label: "Segurança" },
            ]}
          />
        </StaggerItem>
      )}
      {aba === "seguranca" ? (
        <StaggerItem>
          <SecurityTab />
        </StaggerItem>
      ) : aba === "cobranca" ? (
        <StaggerItem>
          <GatewayCard />
        </StaggerItem>
      ) : (
      <div className="grid gap-5 xl:grid-cols-2">
        <StaggerItem>
          <Profile />
        </StaggerItem>
        <StaggerItem className="space-y-5">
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
              {(has("products") || has("customers")) && (
                <Button variant="secondary" icon={<FileSpreadsheet className="h-4 w-4" strokeWidth={1.75} />} onClick={() => router.push("/importar")}>
                  Importar planilha
                </Button>
              )}
              {isOwner && (
                <Button variant="secondary" icon={<Rocket className="h-4 w-4" strokeWidth={1.75} />} onClick={() => router.push("/comecar")}>
                  Abrir início guiado
                </Button>
              )}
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
          <CompanyProfileCard />
        </StaggerItem>
        <StaggerItem className="xl:col-span-2">
          <PlanFeaturesCard />
        </StaggerItem>
        {isOwner && (
          <StaggerItem className="xl:col-span-2">
            <BusinessProfileCard />
          </StaggerItem>
        )}
        <StaggerItem className="xl:col-span-2">
          <ModulesCard />
        </StaggerItem>
        <StaggerItem className="xl:col-span-2">
          <TeamCard />
        </StaggerItem>
        {isOwner && (
          <StaggerItem className="xl:col-span-2">
            <CompanyRulesCard />
          </StaggerItem>
        )}
        <StaggerItem className="xl:col-span-2">
          <Card className="p-5 sm:p-6">
            <CardHeader icon={<Download className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Assinatura e dados" subtitle="Teste grátis, vencimento e exportação dos seus dados em planilha." />
            <div className="mt-5">
              <Button variant="secondary" href="/assinatura">
                Abrir minha assinatura
              </Button>
            </div>
          </Card>
        </StaggerItem>
        <StaggerItem className="xl:col-span-2">
          <DataPrivacyCard />
        </StaggerItem>
        {isOwner && (
          <StaggerItem className="xl:col-span-2">
            <Card className="p-5 sm:p-6">
              <CardHeader icon={<History className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Registro de alterações" subtitle="Quem cancelou vendas, ajustou estoque, mudou preços e permissões. Só o dono vê." />
              <div className="mt-5">
                <Button variant="secondary" href="/auditoria">
                  Abrir o registro
                </Button>
              </div>
            </Card>
          </StaggerItem>
        )}
        {has("products") && (
          <StaggerItem className="xl:col-span-2">
            <CategoriesManager />
          </StaggerItem>
        )}
        <StaggerItem className="xl:col-span-2">
          <Card className="p-5 sm:p-6">
            <CardHeader icon={<LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Sessão" subtitle="Seus dados ficam salvos na nuvem." />
            <div className="mt-5 flex flex-wrap gap-2">
              <Button
                variant="ghost"
                icon={<LogOut className="h-4 w-4" strokeWidth={1.75} />}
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
      )}
    </Stagger>
  );
}
