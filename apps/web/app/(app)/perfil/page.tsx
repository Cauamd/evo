"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock } from "lucide-react";
import { useCompany, useFeature, usePermissions } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Callout, Card, PageHeader, PageSkeleton, SectionTag, Tabs } from "@/components/ui/primitives";
import { PasswordCard, ProfileForm } from "@/components/features/profile/ProfileForm";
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
  const { active } = useCompany();
  const { isOwner } = usePermissions();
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
        <div className="space-y-5">
          <ProfileForm />
          <PasswordCard />
          {isOwner && (
            <Card className="flex flex-wrap items-center gap-3 p-5 sm:p-6">
              <span className="min-w-0 flex-1 text-[14px] text-ink-soft">Logo, cores e dados do recibo de {active?.name ?? "sua empresa"}.</span>
              <Button variant="secondary" onClick={() => ir("personalizacao")}>
                Personalizar a marca
              </Button>
            </Card>
          )}
        </div>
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
