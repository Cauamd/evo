"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, User } from "lucide-react";
import { useCompany, useFeature, usePermissions } from "@evo/data";
import { useAuth } from "@/lib/store/auth";
import { maskPhone } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Callout, Card, CardHeader, PageHeader, PageSkeleton, SectionTag, Tabs } from "@/components/ui/primitives";
import { BrandEditor } from "@/components/features/brand/BrandEditor";

type Aba = "perfil" | "personalizacao";

function Personalizacao() {
  const { isOwner } = usePermissions();
  const allowed = useFeature("marca-propria");
  if (!allowed)
    return (
      <Callout tone="info" title="Faz parte do plano Deluxe" action={<Button size="sm" variant="primary" href="/planos">Ver planos</Button>}>
        Use o seu logo, as suas cores e os dados do negócio no sistema, nos recibos e nos orçamentos.
      </Callout>
    );
  if (!isOwner)
    return (
      <Callout tone="info" title="Só o dono muda a marca">
        A marca da empresa vale para toda a equipe. Peça ao dono se quiser mudar alguma coisa.
      </Callout>
    );
  return <BrandEditor />;
}

function PerfilInner() {
  const params = useSearchParams();
  const router = useRouter();
  const session = useAuth((s) => s.session);
  const { active } = useCompany();
  const branded = useFeature("marca-propria");
  const aba: Aba = params.get("aba") === "personalizacao" ? "personalizacao" : "perfil";
  const ir = (v: Aba) => router.replace(v === "personalizacao" ? "/perfil?aba=personalizacao" : "/perfil");

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag>Minha empresa</SectionTag>} first="Perfil e marca." second="Seus dados e a cara do seu negócio no sistema." />
      <Tabs
        id="perfil"
        value={aba}
        onChange={ir}
        items={[
          { value: "perfil", label: "Meu perfil" },
          {
            value: "personalizacao",
            label: (
              <span className="inline-flex items-center gap-1.5">
                Personalização {!branded && <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-label="(bloqueado no seu plano)" />}
              </span>
            ),
          },
        ]}
      />
      {aba === "perfil" ? (
        <Card className="p-5 sm:p-6">
          <CardHeader icon={<User className="h-[18px] w-[18px]" strokeWidth={1.75} />} title={session?.name ?? "Meu perfil"} subtitle={active?.name} />
          <dl className="mt-5 grid gap-3 text-[15px] sm:grid-cols-2">
            <div>
              <dt className="text-[13px] text-ink-soft">E-mail</dt>
              <dd className="text-ink">{session?.email ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-ink-soft">WhatsApp</dt>
              <dd className="t-data text-ink">{session?.phone ? maskPhone(session.phone) : "—"}</dd>
            </div>
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="secondary" href="/configuracoes">
              Editar meus dados
            </Button>
            <Button variant="primary" onClick={() => ir("personalizacao")}>
              Personalizar a marca
            </Button>
          </div>
        </Card>
      ) : (
        <Personalizacao />
      )}
    </div>
  );
}

export default function PerfilPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PerfilInner />
    </Suspense>
  );
}
