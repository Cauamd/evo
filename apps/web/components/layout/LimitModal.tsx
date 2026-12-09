"use client";

import { useEffect, useState } from "react";
import { LIMIT_LABEL, type LimitKind, planById } from "@evo/core";
import { usePlan } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

/** Evento global: qualquer erro 53400 do banco abre este aviso (veja Providers). */
export const LIMIT_EVENT = "evo:limit";

export function LimitModal() {
  const [kind, setKind] = useState<LimitKind | null>(null);
  const plan = usePlan();
  useEffect(() => {
    const on = (e: Event) => setKind((e as CustomEvent<LimitKind>).detail);
    window.addEventListener(LIMIT_EVENT, on);
    return () => window.removeEventListener(LIMIT_EVENT, on);
  }, []);
  const label = kind ? LIMIT_LABEL[kind] : null;
  const limit = kind ? planById(plan).limits[kind] : null;
  return (
    <Modal
      open={kind !== null}
      onClose={() => setKind(null)}
      size="sm"
      title="Você chegou ao limite do plano"
      description={
        label
          ? `O plano ${planById(plan).name} permite ${limit ?? "um número limitado de"} ${label.many}${label.per ? ` ${label.per}` : ""}. Escolha um plano maior para continuar.`
          : "Escolha um plano maior para continuar."
      }
      footer={
        <>
          <Button variant="secondary" onClick={() => setKind(null)}>
            Agora não
          </Button>
          <Button href="/planos" onClick={() => setKind(null)}>
            Ver planos
          </Button>
        </>
      }
    >
      <></>
    </Modal>
  );
}
