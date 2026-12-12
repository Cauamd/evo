"use client";

import { formatDate, subscriptionBanner } from "@evo/core";
import { useCompanyProfile, useSubscription } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/primitives";

/** Faixas no alto de todas as telas do app: exclusão agendada, teste grátis e vencimento. */
export function SubscriptionBanner() {
  const { data } = useSubscription();
  const { data: profile } = useCompanyProfile();
  const banner = data ? subscriptionBanner(data) : null;
  const apagarEm = profile?.deletionScheduledFor ?? null;
  if (!banner && !apagarEm) return null;
  return (
    <>
      {apagarEm && (
        <Callout
          tone="erro"
          title={`Esta empresa será excluída em ${formatDate(apagarEm)}`}
          className="mb-5"
          action={
            <Button size="sm" variant="secondary" href="/configuracoes">
              Ver ou desfazer
            </Button>
          }
        >
          Até lá os dados só podem ser lidos e baixados.
        </Callout>
      )}
      {banner && (
        <Callout
          tone={banner.tone === "erro" ? "erro" : banner.tone === "aviso" ? "aviso" : "info"}
          title={banner.title}
          className="mb-5"
          action={
            <Button size="sm" variant="secondary" href="/assinatura">
              Ver minha assinatura
            </Button>
          }
        >
          {banner.text}
        </Callout>
      )}
    </>
  );
}
