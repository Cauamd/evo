"use client";

import { useEffect, useState } from "react";
import { LIMIT_LABEL, type LimitKind, moduleInfo, planById } from "@evo/core";
import { usePlan } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

/** Evento global: qualquer erro 53400 do banco abre este aviso (veja Providers). */
export const LIMIT_EVENT = "evo:limit";

export function LimitModal() {
  // Tipo de limite (products, customers...) ou chave de um módulo que não faz parte do plano.
  const [aviso, setAviso] = useState<string | null>(null);
  const plan = usePlan();
  useEffect(() => {
    const on = (e: Event) => setAviso((e as CustomEvent<string>).detail);
    window.addEventListener(LIMIT_EVENT, on);
    return () => window.removeEventListener(LIMIT_EVENT, on);
  }, []);
  const kind = aviso && aviso in LIMIT_LABEL ? (aviso as LimitKind) : null;
  const modulo = aviso && !kind ? moduleInfo(aviso) : undefined;
  const label = kind ? LIMIT_LABEL[kind] : null;
  const limit = kind ? planById(plan).limits[kind] : null;
  return (
    <Modal
      open={aviso !== null}
      onClose={() => setAviso(null)}
      size="sm"
      title={kind ? "Você chegou ao limite do plano" : "Recurso fora do seu plano"}
      description={
        modulo
          ? `${modulo.label} só faz alterações em planos maiores. Você continua podendo consultar o que já está lá. Escolha um plano maior para continuar.`
          : label
          ? `O plano ${planById(plan).name} permite ${limit ?? "um número limitado de"} ${label.many}${label.per ? ` ${label.per}` : ""}. Escolha um plano maior para continuar.`
          : "Escolha um plano maior para continuar."
      }
      footer={
        <>
          <Button variant="secondary" onClick={() => setAviso(null)}>
            Agora não
          </Button>
          <Button href="/planos" onClick={() => setAviso(null)}>
            Ver planos
          </Button>
        </>
      }
    >
      <></>
    </Modal>
  );
}
