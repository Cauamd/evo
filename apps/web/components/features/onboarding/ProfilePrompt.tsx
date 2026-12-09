"use client";

import { useBusinessProfile, usePermissions } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/primitives";

/** Convida o dono a contar sobre o negócio (perfil usado para falar a língua dele). Some depois de preenchido. */
export function ProfilePrompt() {
  const { isOwner } = usePermissions();
  const { data } = useBusinessProfile();
  if (!isOwner || !data || data.done) return null;
  return (
    <Callout tone="info" title="Conte sobre o seu negócio"
      action={<Button size="sm" variant="secondary" href="/bem-vindo">Responder</Button>}>
      São 5 perguntas rápidas. Assim o Evo usa as palavras do seu dia a dia e destaca o que mais importa.
    </Callout>
  );
}
