"use client";

import { subscriptionBanner } from "@evo/core";
import { useSubscription } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/primitives";

/** Faixa de teste grátis e de vencimento, no alto de todas as telas do app. */
export function SubscriptionBanner() {
  const { data } = useSubscription();
  const banner = data ? subscriptionBanner(data) : null;
  if (!banner) return null;
  return (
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
  );
}
