"use client";

import { usePathname } from "next/navigation";
import { useBusinessProfile, usePermissions } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/primitives";

/** Convida o dono a contar sobre o negócio (perfil usado para falar a língua dele). Some depois de preenchido. */
export function ProfilePrompt() {
  const { isOwner } = usePermissions();
  const { data } = useBusinessProfile();
  const pathname = usePathname();
  if (!isOwner || !data || data.done || pathname.startsWith("/bem-vindo") || pathname.startsWith("/comecar")) return null;
  return (
    <Callout tone="info" title="Conte sobre o seu negócio" className="mb-5"
      action={<Button size="sm" variant="secondary" href="/bem-vindo">Responder</Button>}>
      São 5 perguntas rápidas. Assim o Evo usa as palavras do seu dia a dia e destaca o que mais importa.
    </Callout>
  );
}
